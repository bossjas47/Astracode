import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { backdropOf } from '@/core/backdrop';
import type { Conversation, Message } from '@/core/chat';
import { Follow } from '@/core/follow';
import { leftOf, POWER } from '@/core/models';
import { rowsOf, workOf, type ListRow } from '@/core/rows';
import { now as doingNow } from '@/core/steps';
import { L, lang, useLang } from '@/i18n';
import { troubleText } from '@/i18n/errors';
import { Button, Glass, IconButton, LightField, Pet, Press, Ring, Strip, TopFade, Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber, useInbox, useKyber } from '../kyber';
import { clearFor, offer } from '../notify';
import { leftover } from '../pick';
import { receive } from '../share';
import { offerUpdate } from '../update';
import { useTheme } from '../theme';
import { usePref } from '../usePref';
import { useStreamRate } from '../useStreamRate';
import { openWeb } from '../web';
import { Backdrop } from './Backdrop';
import { Banner } from './Banner';
import { TasksLine } from './Cards';
import { Composer, type ComposerRef } from './Composer';
import { openMenu, openSpaces } from './Menu';
import { ModelButton, openModel } from './Model';
import { openLimits } from './Limits';
import { openPlus } from './Plus';
import { ChatRowView, editSheet } from './Row';

const keyOf = (r: ListRow) => r.key, typeOf = (r: ListRow) => r.type === 'text' ? (r.text.includes('```') ? 'code' : /^\|.*\|$/m.test(r.text) ? 'table' : 'text') : r.type;
const follow = { autoscrollToBottomThreshold: 0.15, animateAutoScrollToBottom: false, startRenderingFromBottom: true };
const HELLO = () => [L('Ask anything', 'ถามอะไรก็ได้'), L('Ready when you are', 'พร้อมช่วยแล้ว'), L('What are you working on?', 'วันนี้ให้ช่วยอะไรดี')];

/** หน้าแชต: เนื้อหาเต็มจอ ปุ่มลอยเป็นเกาะแก้ว ช่องพิมพ์อยู่ล่างสุดและติดกับคีย์บอร์ด */
export function ChatScreen({ conv }: { conv: Conversation }) {
  const s = useSyncExternalStore(conv.subscribe, conv.snapshot), { c } = useTheme(), inset = useSafeAreaInsets(), { width, height } = useWindowDimensions(), { me } = useKyber(), inbox = useInbox();
  useLang(); usePref('model'); usePref('effort'); usePref('sub');
  const list = useRef<FlashListRef<ListRow>>(null), box = useRef<ComposerRef>(null), tail = useMemo(() => new Follow(), [conv]), rate = useStreamRate(conv.pacer, tail), [dockH, setDock] = useState(74), [allH, setAll] = useState(74), [open, setOpen] = useState<ReadonlySet<string>>(new Set()), [away, setAway] = useState(false), calmAt = useRef(0), [hello] = useState(() => Math.floor(Math.random() * 3));
  const kb = useReanimatedKeyboardAnimation(), bottom = inset.bottom + 8, busy = s.phase !== 'idle', rows = useMemo(() => rowsOf(s.messages, busy, open, s.sum), [s.messages, busy, open, s.sum]), empty = !s.messages.length && !s.loading;
  const dock = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, kb.height.value + inset.bottom) }] })), lift = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(0, kb.height.value + inset.bottom) / 2 }] })), room = useAnimatedStyle(() => ({ height: Math.max(0, -kb.height.value - inset.bottom) }));
  const act = useMemo(() => ({ onEdit: (m: Message) => { if (conv.snapshot().phase === 'idle') editSheet(m, conv); }, onType: () => box.current?.focus(), onMore: (key: string) => setOpen(o => { const n = new Set(o); if (!n.delete(key)) n.add(key); return n; }) }), [conv]);
  const draw = useCallback(({ item }: { item: ListRow }) => <View style={st.row}><ChatRowView row={item} conv={conv} act={act} /></View>, [conv, act]);
  const last = s.messages.at(-1), live = last?.streaming ? last : null;
  // ส่งแล้วต้องเห็นคำถามของตัวเองและคำตอบที่กำลังมา · รายการวัดความสูงของแถวใหม่ ปุ่มล่าง และคีย์บอร์ดไม่พร้อมกัน เลื่อนครั้งเดียวจึงค้างครึ่งทางและฟองทับบรรทัดสถานะ
  const toEnd = useCallback(() => { const go = () => list.current?.scrollToEnd({ animated: false }), a = requestAnimationFrame(go), t = [40, 110, 240].map(ms => setTimeout(go, ms)); return () => { cancelAnimationFrame(a); t.forEach(clearTimeout); }; }, []);
  useEffect(() => { if (!busy) { calmAt.current = Date.now(); return; } rate.start(); tail.end(); setAway(false); return toEnd(); }, [busy]);
  useEffect(() => { if (busy && !away) return toEnd(); }, [allH]);
  useEffect(() => receive(() => box.current), []);
  useEffect(() => { void leftover().then(got => { if (got.length) void box.current?.attach(async () => got); }); }, []);
  useEffect(() => { const t = setTimeout(() => void offerUpdate(), 6000); return () => clearTimeout(t); }, []);
  // เริ่มแชต: แสงเต็มจอดูดกลับเข้าช่องพิมพ์ แล้วกลายเป็นไฟรอบขอบ
  const [spread, setSpread] = useState(empty), [flash, setFlash] = useState(0);
  useEffect(() => { if (empty) { setSpread(true); return; } if (!spread) return; const t = setTimeout(() => { setSpread(false); setFlash(n => n + 1); }, 1050); return () => clearTimeout(t); }, [empty]);
  // แสงเว้นรอบตัวหนังสือและผลึก
  const [spots, setSpots] = useState<Record<string, [number, number, number, number]>>({});
  const spot = (k: string, e: LayoutChangeEvent) => { const { x, y, width: w, height: h } = e.nativeEvent.layout; setSpots(m => { const o = m[k]; return o && Math.abs(o[0] - x) + Math.abs(o[1] - y) + Math.abs(o[2] - w) + Math.abs(o[3] - h) < 2 ? m : { ...m, [k]: [x, y, w, h] }; }); };
  const quiet = useMemo(() => { const { title: t, where: o, pet: p } = spots; if (!t || !o) return []; const x = Math.min(t[0], o[0]), r = Math.max(t[0] + t[2], o[0] + o[2]); return [x, t[1], r - x, Math.max(20, o[1] + o[3] - t[1] - 6), 30, 4, 104, ...(p ? [p[0] + 16, p[1] + 18, p[2] - 32, p[3] - 24, 40, 4, 70] : [])]; }, [spots]);
  const began = useRef(0);
  useEffect(() => { if (busy) { began.current = Date.now(); return; } if (began.current && Date.now() - began.current > 15e3) void offer(); began.current = 0; }, [busy]); // คำตอบแรกที่นาน: ตอนนี้ผู้ใช้เข้าใจแล้วว่าแจ้งเตือนมีไว้ทำอะไร
  useEffect(() => { if (s.id) void clearFor(s.id); }, [s.id, s.messages.length]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const n = e.nativeEvent, far = tail.scroll(n.contentSize.height, n.layoutMeasurement.height, n.contentOffset.y); rate.scroll.onScroll(e); if (far !== away) setAway(far); };
  const onGrow = (_: number, h: number) => { if (tail.grew(h) && (busy || Date.now() - calmAt.current < 1500)) list.current?.scrollToEnd({ animated: false }); }; // ข้อความมาก้อนใหญ่ (ต่อสายใหม่) หรือแถวใต้คำตอบเพิ่งขึ้น: ตามไปท้ายเอง
  const left = leftOf(kyber.usage()), back = useMemo(() => backdropOf(me), [me?.bg]), over = back ? { color: '#fff', textShadowColor: 'rgba(0,0,0,.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 16 } : null, wide = Math.min(760, width - inset.left - inset.right), low = height < 520, top = inset.top + 6, doing = live ? doingNow({ ...live, work: workOf(live) }, lang()) : '';
  return (
    <View style={{ flex: 1, backgroundColor: c.ground, overflow: 'hidden' }}>
      {back ? <Backdrop g={back} talk={!empty} /> : (empty || spread) && <LightField w={width} h={height} wide={wide} dock={bottom + 29} effort={kyber.effort()} lit={empty} quiet={quiet} />}
      {empty ? (
        <Animated.View style={[st.start, lift, low ? { paddingTop: top + 46, paddingBottom: allH + bottom } : { paddingBottom: Math.max(dockH + 90, allH + 24) + bottom }]}>
          {!low && <View onLayout={e => spot('pet', e)}><Pet size={104} power={POWER[kyber.effort()]} /></View>}
          <Txt kind="start" onLayout={e => spot('title', e)} style={[{ textAlign: 'center' }, over]} accessibilityRole="header">{HELLO()[hello]}</Txt>
          <Press onLayout={e => spot('where', e)} onPress={() => openSpaces()} label={s.folder ? L('Saved in a workspace', 'เก็บใน Workspace') : L('No workspace', 'ไม่ได้อยู่ใน Workspace')} style={[st.where, back && { backgroundColor: c.glass }]}><Icon name="folder" size={16} color={c.muted} /><Txt kind="label" tone="body">{s.folder ? kyber.snapshot().folders.find(f => f.id === s.folder)?.name ?? 'Workspace' : L('No workspace', 'ยังไม่อยู่ใน Workspace')}</Txt><Icon name="down" size={14} color={c.muted} /></Press>
        </Animated.View>
      ) : (
        <FlashList key={conv.uid} ref={list} data={rows} renderItem={draw} keyExtractor={keyOf} getItemType={typeOf} maintainVisibleContentPosition={follow} {...rate.scroll} onScroll={onScroll} onScrollBeginDrag={() => { tail.drag(); rate.scroll.onScrollBeginDrag(); }} onContentSizeChange={onGrow} scrollEventThrottle={32} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled"
          onStartReached={() => void conv.loadOlder()} onStartReachedThreshold={0.4} testID="messages"
          ListHeaderComponent={<View style={{ paddingTop: top + 60, paddingHorizontal: 18 }}>{!!s.title && !s.older && <Txt kind="title" accessibilityRole="header">{s.title}</Txt>}{s.offline && <Txt kind="small" tone="muted">{L('Offline. This is the copy on your phone.', 'ไม่มีเน็ต นี่คือฉบับที่เก็บในเครื่อง')}</Txt>}</View>}
          ListFooterComponent={<><View style={{ height: allH + bottom + 18 }} /><Animated.View style={room} /></>} />
      )}

      {!empty && !back && <TopFade h={top + 66} />}
      <View pointerEvents="box-none" style={[st.top, { top, left: 8 + inset.left, right: 8 + inset.right }]}>
        <Glass radius={22.9}><IconButton name="sidebar" label={inbox.count ? L(`Menu. ${inbox.count} waiting for you`, `เมนู รอคุณ ${inbox.count} เรื่อง`) : L('Menu', 'เมนู')} onPress={openMenu} badge={inbox.count > 0} testID="menu" style={st.round} /></Glass>
        <View style={{ flexShrink: 1, alignItems: 'center' }}><ModelButton /></View>
        <Glass radius={22.9}><Press onPress={() => openLimits(conv)} testID="limit" label={L(`Limit left ${Math.round(left)}%. More`, `ลิมิตเหลือ ${Math.round(left)}% เพิ่มเติม`)} style={st.round}><Ring left={left} /><View style={StyleSheet.absoluteFill}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={15} /></View></View></Press></Glass>
      </View>

      <Animated.View pointerEvents="box-none" onLayout={e => { const h = Math.round(e.nativeEvent.layout.height); if (!away && Math.abs(h - allH) > 1) setAll(h); }} style={[st.dock, { bottom, width: wide, left: (width - wide) / 2 }, dock]}>
        {away && !empty && <View style={{ alignItems: 'center', marginBottom: 10 }}><Glass radius={22}><IconButton name="down" label={L('Go to the end', 'ไปท้ายแชต')} onPress={() => { tail.end(); setAway(false); list.current?.scrollToEnd({ animated: true }); }} testID="to-end" /></Glass></View>}
        {inbox.items[0] && !busy && <Press onPress={() => router.push('/jobs')} testID="waiting" label={L(`${inbox.count} waiting for your answer`, `รอคำตอบจากคุณ ${inbox.count} เรื่อง`)} style={[st.pill, { backgroundColor: c.solid, borderColor: c.accent }]}><Icon name="hand" size={17} color={c.accentText} /><Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>{L(`${inbox.items[0].from} asks: ${inbox.items[0].action}`, `${inbox.items[0].from} ขอ: ${inbox.items[0].action}`)}</Txt>{inbox.count > 1 && <Txt kind="small" tone="muted">+{inbox.count - 1}</Txt>}<Icon name="right" size={15} color={c.muted} /></Press>}
        {!busy && !s.trouble && <Banner fresh={empty} typing={() => !!box.current?.text().trim()} />}
        <TasksLine tasks={s.tasks} />
        {busy && <View style={st.working} accessible accessibilityLiveRegion="polite" accessibilityLabel={s.phase === 'reconnecting' ? L('Connecting again', 'กำลังต่อใหม่') : L('The AI is working', 'AI กำลังทำงาน')}><Pet size={42} mood={live && !doing && live.content ? 'work' : 'think'} power={POWER[kyber.effort()]} /><Strip effort={kyber.effort()} /><Txt kind="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{s.phase === 'reconnecting' ? L('Connection dropped, connecting again…', 'สายหลุด กำลังต่อใหม่…') : doing || (live?.content ? L('Writing…', 'กำลังเขียน…') : L('Reading your question…', 'กำลังอ่านคำถาม…'))}</Txt></View>}
        {s.trouble && <View testID="trouble" accessibilityLiveRegion="assertive" style={[st.trouble, { backgroundColor: c.solid, borderColor: c.line }]}>
          <View style={{ flexDirection: 'row', gap: 10 }}><Icon name="alert" size={19} color={c.red} /><Txt kind="small" style={{ flex: 1 }}>{troubleText(s.trouble)}</Txt><IconButton name="x" size={16} label={L('Close', 'ปิด')} onPress={() => conv.dismiss()} style={{ marginTop: -10, marginRight: -8 }} /></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {s.trouble.retry && <Button title={L('Try again', 'ลองใหม่')} icon="refresh" onPress={() => void conv.retry(kyber.choice())} testID="retry" />}
            {['model', 'crowded', 'cap', 'plan', 'picture', 'audio', 'empty', 'refused'].includes(s.trouble.code) && <Button title={L('Choose a model', 'เลือกโมเดล')} onPress={openModel} />}
            {['limit', 'wallet'].includes(s.trouble.code) && <Button title={L('Top up or upgrade', 'เติมเงินหรืออัปเกรด')} icon="wallet" onPress={() => openWeb('/plans', L('Plans', 'แพลน'))} />}
            {s.trouble.code === 'gone' && <Button title={L('New chat', 'แชตใหม่')} icon="newchat" onPress={() => kyber.open(null)} />}
          </View>
        </View>}
        <Composer key={conv.uid} ref={box} conv={conv} busy={busy} queue={s.queue} advisor={s.advisor} onPlus={() => { if (box.current) openPlus(box.current, dockH + bottom); }} onHeight={setDock} glow={!!back || !empty && !spread} flash={flash} />
      </Animated.View>
    </View>
  );
}
const st = StyleSheet.create({
  row: { paddingHorizontal: 18, width: '100%', maxWidth: 760, alignSelf: 'center' }, start: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 6 }, where: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: 22 },
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }, round: { width: 46, height: 46, borderRadius: 22.9, alignItems: 'center', justifyContent: 'center' }, dock: { position: 'absolute' },
  working: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 6 }, trouble: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10, marginHorizontal: 8, marginBottom: 8 }, pill: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 14, marginHorizontal: 10, marginBottom: 8 },
});
