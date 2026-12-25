import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASE } from '@/core/api';
import { grouped, type ChatRow, type Group } from '@/core/chats';
import { baht, L, useLang } from '@/i18n';
import { Glass, IconButton, Line, Press, Row, Txt } from '../bits';
import { Icon, type IconName } from '../Icon';
import { kyber, useChats, useInbox, useKyber } from '../kyber';
import { confirm, openSheet, show, toast } from '../overlay';
import { useTheme } from '../theme';
import { openWeb } from '../web';

/** เกาะเมนู: ไปหน้าอื่น แชตใหม่ ค้นหา และรายการแชต · ปัดซ้ายหรือแตะข้างนอกเพื่อปิด */
export const openMenu = () => { void kyber.list?.refresh(); show((close, closing) => <Menu close={close} closing={closing} />); };
const NAME: Record<Group['key'], () => string> = { pinned: () => L('Pinned', 'ปักหมุด'), today: () => L('Today', 'วันนี้'), yesterday: () => L('Yesterday', 'เมื่อวาน'), week: () => L('Last 7 days', '7 วันที่ผ่านมา'), month: () => L('Last 30 days', '30 วันที่ผ่านมา'), older: () => L('Older', 'เก่ากว่านั้น') };
type Item = { t: 'head'; key: string; text: string } | { t: 'chat'; key: string; chat: ChatRow } | { t: 'hit'; key: string; id: number; title: string; text: string };

function Menu({ close, closing }: { close: () => void; closing: boolean }) {
  const { c } = useTheme(), inset = useSafeAreaInsets(), { width } = useWindowDimensions(), { me, conv, folders } = useKyber(), list = useChats(), inbox = useInbox(), calm = useReducedMotion(), W = Math.min(330, width - 56), x = useSharedValue(-W - 20), here = conv?.snapshot().id;
  const [q, set] = useState(''), [searching, search] = useState(false), [hits, setHits] = useState<{ chat_id: number; title: string; snippet: string }[] | null>(null), [readable, setReadable] = useState<Set<number> | null>(null);
  useLang();
  useEffect(() => { x.value = calm ? (closing ? -W - 20 : 0) : withTiming(closing ? -W - 20 : 0, { duration: closing ? 170 : 240, easing: Easing.out(Easing.cubic) }); }, [closing]);
  useEffect(() => { if (list.offline) void kyber.cache?.readable().then(setReadable); }, [list.offline]);
  useEffect(() => { const w = q.trim(); if (w.length < 2) { setHits(null); return; } let live = true; const t = setTimeout(() => { kyber.api<{ chat_id: number; title: string; snippet: string }[]>('/api/chats/search?q=' + encodeURIComponent(w)).then(v => { if (live) setHits(v); }, () => { if (live) setHits([]); }); }, 300); return () => { live = false; clearTimeout(t); }; }, [q]);
  const pan = Gesture.Pan().activeOffsetX(-12).failOffsetY([-14, 14]).onUpdate(e => { x.value = Math.min(0, e.translationX); }).onEnd(e => { if (e.translationX < -70 || e.velocityX < -600) runOnJS(close)(); else x.value = withTiming(0, { duration: 150 }); });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] })), veil = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 + x.value / W) }));
  const go = (f: () => void) => { close(); setTimeout(f, 60); };
  const items = useMemo<Item[]>(() => {
    const w = q.trim().toLowerCase();
    if (w) { const by = list.chats.filter(h => h.title.toLowerCase().includes(w)), seen = new Set(by.map(h => h.id)); return [...by.map(chat => ({ t: 'chat' as const, key: 'c' + chat.id, chat })), ...(hits ?? []).filter(h => !seen.has(h.chat_id) && !!seen.add(h.chat_id)).map(h => ({ t: 'hit' as const, key: 'h' + h.chat_id, id: h.chat_id, title: h.title, text: h.snippet }))]; }
    return grouped(list.chats).flatMap(g => [{ t: 'head' as const, key: g.key, text: NAME[g.key]() }, ...g.chats.map(chat => ({ t: 'chat' as const, key: 'c' + chat.id, chat }))]);
  }, [list.chats, q, hits]);
  const nav = (icon: IconName, title: string, f: () => void, o: { on?: boolean; count?: number; testID?: string } = {}) => <Press key={title} onPress={() => go(f)} testID={o.testID} label={o.count ? `${title}. ${L(`${o.count} waiting for you`, `รอคุณ ${o.count} เรื่อง`)}` : title} state={{ selected: o.on }} style={[s.nav, o.on && { backgroundColor: c.fill }]}><Icon name={icon} size={20} /><Txt kind="label" style={{ flex: 1 }}>{title}</Txt>{o.count ? <View style={[s.count, { backgroundColor: c.accent }]}><Txt kind="tiny" maxFontSizeMultiplier={1.2} style={{ color: c.dark ? '#2b0f04' : '#fff', fontFamily: 'KyberSans-SemiBold' }}>{o.count}</Txt></View> : null}</Press>;
  const chatRow = (h: ChatRow) => { const off = !!readable && list.offline && !readable.has(h.id); return (
    <View style={[s.chat, h.id === here && { backgroundColor: c.fill }]}>
      <Press onPress={() => go(() => kyber.open(h.id))} onLongPress={() => chatSheet(h)} disabled={off} testID={'chat-' + h.id} label={h.title} style={s.title}><Txt kind="row" numberOfLines={1}>{h.title || L('New chat', 'แชตใหม่')}</Txt></Press>
      <IconButton name="more" size={18} color={c.muted} label={L(`Options for ${h.title}`, `ตัวเลือกของ ${h.title}`)} onPress={() => chatSheet(h)} />
    </View>); };
  const top = (
    <View>
      {!searching && <>
        {nav('msg', L('Chat', 'แชต'), () => {}, { on: true })}
        {nav('inbox', L('Jobs', 'งาน'), () => router.push('/jobs'), { count: inbox.count, testID: 'nav-jobs' })}
        {nav('code', 'Code', () => openWeb('/code', 'Code'), { testID: 'nav-code' })}
        {nav('users', 'Dex', () => openWeb('/dex', 'OpenDex'), { testID: 'nav-dex' })}
        <Line style={{ marginVertical: 8 }} />
        {nav('newchat', L('New chat', 'แชตใหม่'), () => kyber.open(null), { testID: 'new-chat' })}
        <View style={s.three}>{([['folder', 'Workspace', () => openSpaces()], ['layers', 'Artifacts', () => openWeb("/chat", "Artifacts", "artifacts")], ['bookmark', L('Saved', 'ที่บันทึก'), () => openSaved()]] as [IconName, string, () => void][]).map(([i, t, f]) => <Press key={t} label={t} onPress={() => go(f)} style={s.tile}><Icon name={i} size={20} /><Txt kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1}>{t}</Txt></Press>)}</View>
      </>}
      {list.offline && <Txt kind="small" tone="muted" style={{ padding: 10 }}>{L('Offline. Chats you opened before can still be read.', 'ไม่มีเน็ต แชตที่เคยเปิดยังอ่านได้')}</Txt>}
    </View>
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.veil }, veil]}><Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel={L('Close the menu', 'ปิดเมนู')} accessibilityRole="button" /></Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ position: 'absolute', left: 8 + inset.left, top: inset.top + 6, bottom: inset.bottom + 8, width: W }, panel]}>
          <Glass open radius={26} style={{ flex: 1 }}>
            <View style={{ flex: 1, padding: 8 }}>
              <View style={s.head}>
                {searching ? <TextInput autoFocus value={q} onChangeText={set} placeholder={L('Search chats', 'ค้นหาแชต')} placeholderTextColor={c.muted} accessibilityLabel={L('Search chats', 'ค้นหาแชต')} testID="chat-search" style={[s.search, { color: c.ink, backgroundColor: c.fill }]} /> : <Txt kind="head" style={{ flex: 1, paddingLeft: 10 }}>Kyber</Txt>}
                <IconButton name={searching ? 'x' : 'search'} label={searching ? L('Close search', 'ปิดการค้นหา') : L('Search chats', 'ค้นหาแชต')} onPress={() => { search(!searching); set(''); }} testID="menu-search" />
                {!searching && <IconButton name="x" label={L('Close the menu', 'ปิดเมนู')} onPress={close} />}
              </View>
              <FlashList data={items} keyExtractor={i => i.key} getItemType={i => i.t} ListHeaderComponent={top} onEndReached={() => { if (!q) void kyber.list?.loadMore(); }} onEndReachedThreshold={0.6} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
                ListEmptyComponent={list.loading ? null : <Txt kind="small" tone="muted" style={{ padding: 12 }}>{q.trim() ? (hits || q.trim().length < 2 ? L('No chat matches.', 'ไม่มีแชตที่ตรง') : L('Searching…', 'กำลังค้น…')) : L('Your chats will show here.', 'แชตของคุณจะอยู่ตรงนี้')}</Txt>}
                renderItem={({ item: i }) => i.t === 'head' ? <Txt kind="small" tone="muted" style={s.group}>{i.text}</Txt> : i.t === 'chat' ? chatRow(i.chat) : <Press onPress={() => go(() => kyber.open(i.id))} label={i.title} style={[s.title, { paddingVertical: 8 }]}><Txt kind="row" numberOfLines={1}>{i.title}</Txt><Txt kind="tiny" tone="muted" numberOfLines={2}>{i.text}</Txt></Press>} />
              <Line />
              <Press onPress={() => go(() => router.push('/me'))} label={L('Your account', 'บัญชีของคุณ')} testID="nav-me" style={s.me}><View style={[s.face, { backgroundColor: c.ink }]}><Txt kind="label" maxFontSizeMultiplier={1.2} tone="onInk">{(me?.email ?? '?')[0]!.toUpperCase()}</Txt></View><View style={{ flex: 1 }}><Txt kind="label" numberOfLines={1}>{me?.email.split('@')[0] ?? ''}</Txt><Txt kind="tiny" tone="muted" numberOfLines={1}>{me ? `${me.plan.name} · Wallet ${baht(me.balance)}` : ''}</Txt></View><Icon name="settings" size={18} color={c.muted} /></Press>
            </View>
          </Glass>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
const bad = (e: unknown) => toast((e as Error).message, true);

/** ตัวเลือกของหนึ่งแชต */
export function chatSheet(h: ChatRow): void {
  openSheet(h.title || L('New chat', 'แชตใหม่'), close => { const go = (f: () => void) => () => { close(); setTimeout(f, 200); }; return <View>
    <Row icon="pin" title={h.pinned ? L('Unpin', 'เลิกปักหมุด') : L('Pin to the top', 'ปักหมุดไว้บนสุด')} onPress={go(() => kyber.list?.pin(h.id, !h.pinned).catch(bad))} />
    <Row icon="pen" title={L('Rename', 'เปลี่ยนชื่อ')} onPress={go(() => openSheet(L('Rename', 'เปลี่ยนชื่อ'), c2 => <Rename h={h} close={c2} />))} testID="chat-rename" />
    <Row icon="folder" title={L('Move to a workspace', 'ย้ายไป Workspace')} onPress={go(() => openSpaces(h))} />
    <Row icon="share" title={L('Share a link', 'แชร์ลิงก์')} onPress={go(() => shareChat(h.id))} />
    <Row icon="archive" title={L('Archive', 'เก็บถาวร')} onPress={go(() => { leave(h.id); kyber.list?.archive(h.id).catch(bad); })} />
    <Row icon="trash" danger title={L('Delete', 'ลบ')} note={L('Stays in the bin for 30 days', 'อยู่ในถังขยะ 30 วัน')} testID="chat-delete" onPress={go(() => { leave(h.id); kyber.list?.remove(h.id).then(() => toast(L('Moved to the bin', 'ย้ายไปถังขยะแล้ว')), bad); })} />
  </View>; });
}
const leave = (id: number) => { if (kyber.snapshot().conv?.snapshot().id === id) kyber.open(null); };
function Rename({ h, close }: { h: ChatRow; close: () => void }) {
  const { c } = useTheme(), [t, set] = useState(h.title), save = () => { if (t.trim()) kyber.list?.rename(h.id, t.trim().slice(0, 80)).catch(bad); close(); };
  return <View style={{ gap: 12 }}><TextInput autoFocus value={t} onChangeText={set} maxLength={80} onSubmitEditing={save} accessibilityLabel={L('Name of the chat', 'ชื่อแชต')} testID="rename-input" style={[s.search, { color: c.ink, backgroundColor: c.fill, minHeight: 50, flex: 0 }]} /><Press label={L('Save', 'บันทึก')} onPress={save} testID="rename-save" style={{ minHeight: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><Txt kind="label" tone="onInk">{L('Save', 'บันทึก')}</Txt></Press></View>;
}
/** ลิงก์แชร์: บอกก่อนว่าใครเห็นอะไร แล้วเปิดแผ่นแชร์ของเครื่อง */
export async function shareChat(id: number): Promise<void> {
  if (!await confirm({ title: L('Share this chat?', 'แชร์แชตนี้ไหม'), text: L('Anyone with the link can read the whole chat, including what you add later. You can turn the link off on the website.', 'ทุกคนที่มีลิงก์อ่านได้ทั้งแชต รวมที่คุยเพิ่มทีหลัง ปิดลิงก์ได้บนเว็บ'), ok: L('Create the link', 'สร้างลิงก์') })) return;
  try { const { share_token } = await kyber.api<{ share_token: string }>(`/api/chats/${id}/share`, { method: 'POST' }); await Share.share({ message: `${BASE}/share?t=${share_token}` }); } catch (e) { bad(e); }
}
/** Workspace: เลือกที่เก็บของแชต หรือเริ่มแชตใหม่ในนั้น · คำสั่งและเอกสารแก้บนเว็บ */
export function openSpaces(move?: ChatRow): void {
  openSheet('Workspace', close => { const { folders } = kyber.snapshot(), pick = (id: number | null) => { close(); if (move) kyber.list?.move(move.id, id).catch(bad); else kyber.open(null, id); }; return <View>
    <Row icon="x" title={L('No workspace', 'ไม่ใช้ Workspace')} on={move ? !move.folder_id : undefined} onPress={() => pick(null)} />
    {folders.map(f => <Row key={f.id} icon="folder" title={f.name} on={move ? move.folder_id === f.id : undefined} onPress={() => pick(f.id)} />)}
    {!folders.length && <Txt kind="small" tone="muted" style={{ padding: 10 }}>{L('A workspace keeps chats, instructions and documents of one topic together. Create the first one on the website.', 'Workspace เก็บแชต คำสั่ง และเอกสารของเรื่องเดียวกันไว้ด้วยกัน สร้างอันแรกได้บนเว็บ')}</Txt>}
    <Row icon="settings" title={L('Manage workspaces', 'จัดการ Workspace')} onPress={() => { close(); openWeb("/chat", "Workspace", "spaces"); }} />
  </View>; });
}
type Star = { id: number; chat_id: number; title: string; content: string };
const openSaved = () => openSheet(L('Saved', 'ที่บันทึก'), close => <Saved close={close} />, { tall: true });
function Saved({ close }: { close: () => void }) {
  const [list, set] = useState<Star[] | null>(null);
  useEffect(() => { kyber.api<Star[]>('/api/bookmarks').then(v => set(Array.isArray(v) ? v : []), () => set([])); }, []);
  if (!list) return <Txt tone="muted">{L('Loading…', 'กำลังโหลด…')}</Txt>;
  return <View>{list.length ? list.map(x => <Row key={x.id} icon="bookmark" title={x.title} note={x.content.replace(/[#*`>\u2063]/g, '').slice(0, 140)} onPress={() => { close(); kyber.open(x.chat_id); }} />) : <Txt tone="body">{L('Answers you save are kept here. Tap the bookmark under an answer.', 'คำตอบที่บันทึกไว้จะอยู่ที่นี่ แตะรูปที่คั่นหนังสือใต้คำตอบ')}</Txt>}</View>;
}
const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 48 }, search: { flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, fontFamily: 'KyberSans-Regular', fontSize: 16 }, nav: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 46, borderRadius: 15, paddingHorizontal: 12 }, count: { minWidth: 24, height: 24, borderRadius: 8, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  three: { flexDirection: 'row', gap: 4, marginTop: 6, marginBottom: 6 }, tile: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 15, minHeight: 60 }, group: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 }, chat: { flexDirection: 'row', alignItems: 'center', borderRadius: 14 }, title: { flex: 1, minHeight: 46, justifyContent: 'center', paddingLeft: 12 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 8, marginTop: 4, borderRadius: 16 }, face: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
