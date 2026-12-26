// หน้าทดสอบเฟส 0: แชต 300 ข้อความ + คำตอบ 20,000 ตัวอักษรที่ไหลเข้ามา · ผ่านตัวอ่านสตรีมตัวจริงทุกขั้น ยกเว้นเครือข่าย
// สั่งจากลิงก์ได้: dev.hypatir.kyber://lab?mode=split&cps=400&auto=1 · ผลออกทาง console เป็นบรรทัด KYBER_LAB {json}
import { Follow } from '@/core/follow';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blocks, splitBlocks } from '@/core/segments';
import { applyEvent, newAnswer, Pacer, SseReader } from '@/core/stream';
import { Markdown } from '@/ui/Markdown';
import { useTheme } from '@/ui/theme';
import { useStreamRate } from '@/ui/useStreamRate';
import fixture from '../../tests/fixtures/stream-20k.json';
import { history } from './history';

type Mode = 'whole' | 'split';
type Item = { key: string; kind: 'user' | 'md'; text: string; live?: boolean };
type Live = { items: Item[]; chars: number };

const report = (o: Record<string, unknown>) => console.log('KYBER_LAB ' + JSON.stringify(o));

const Row = memo(function Row({ item }: { item: Item }) {
  const { c } = useTheme();
  if (item.kind === 'user') return <View style={[s.ask, { backgroundColor: c.wash, borderColor: c.line }]}><Text style={[s.askText, { color: c.ink }]}>{item.text}</Text></View>;
  return <View style={s.say}><Markdown text={item.text} live={item.live} /></View>;
});
const renderItem = ({ item }: { item: Item }) => <Row item={item} />;
// ชนิดของช่อง: รายการใช้วิวเก่าซ้ำกับเนื้อหาแบบเดียวกัน (ตารางแทนตาราง โค้ดแทนโค้ด) ไม่ต้องสร้างใหม่ระหว่างเลื่อน
const keyOf = (i: Item) => i.key, typeOf = (i: Item) => i.kind === 'user' ? 'user' : (i.text.includes('```') ? 'code' : '') + (/^\|.*\|$/m.test(i.text) ? 'table' : '') || 'text';
const follow = { autoscrollToBottomThreshold: 0.15, animateAutoScrollToBottom: false, startRenderingFromBottom: true };

/** นับเฟรมของเธรด JS ระหว่างเล่น */
function frameMeter() {
  let on = true, last = 0, frames = 0, slow = 0, max = 0;
  const tick = (t: number) => { if (!on) return; if (last) { const d = t - last; frames++; if (d > 25) slow++; if (d > max) max = d; } last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return () => { on = false; return { frames, slow, max: Math.round(max) }; };
}

export function StreamLab() {
  const q = useLocalSearchParams<{ mode?: string; cps?: string; n?: string; auto?: string; calm?: string }>(); // calm=0: วาดถี่เท่าเดิมตลอด ไว้เทียบผล
  const { c } = useTheme(), inset = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>(q.mode === 'whole' ? 'whole' : 'split');
  const [live, setLive] = useState<Live | null>(null);
  const [status, setStatus] = useState('idle');
  const stop = useRef<(() => void) | null>(null), pace = useRef<Pacer | null>(null), tail = useMemo(() => new Follow(), []), list = useRef<FlashListRef<Item>>(null), rate = useStreamRate(pace, tail), calm = q.calm !== '0';
  const cps = Math.max(20, Number(q.cps) || 400), count = Math.min(2000, Math.max(0, Number(q.n ?? 300)));

  const past = useMemo<Item[]>(() => history(count).flatMap((m): Item[] => m.role === 'user' ? [{ key: m.id, kind: 'user', text: m.text }]
    : (mode === 'split' ? splitBlocks(m.text) : [m.text]).map((text, i) => ({ key: `${m.id}:${i}`, kind: 'md' as const, text }))), [count, mode]);

  const play = useCallback(() => {
    stop.current?.();
    const lines = fixture.sse.match(/^data:.*\n\n/gm) ?? [], reader = new SseReader(), answer = newAnswer(), blocks = new Blocks(), closed: Item[] = [];
    let used = 0, flushes = 0, slowFlush = 0;
    const draw = () => {
      const t = Date.now(); flushes++;
      if (mode === 'whole') setLive({ items: [{ key: 'live', kind: 'md', text: answer.content, live: !answer.done }], chars: answer.content.length });
      else {
        blocks.push(answer.content.slice(used)); used = answer.content.length;
        while (closed.length < blocks.done.length) closed.push({ key: 'live:' + closed.length, kind: 'md', text: blocks.done[closed.length]! });
        setLive({ items: blocks.tail ? [...closed, { key: 'live:' + closed.length, kind: 'md', text: blocks.tail, live: !answer.done }] : [...closed], chars: used });
      }
      if (Date.now() - t > 8) slowFlush++;
    };
    const pacer = new Pacer(draw, 20), meter = frameMeter(), t0 = Date.now(); pace.current = calm ? pacer : null; rate.start(); tail.end(); list.current?.scrollToEnd({ animated: false }); // ตามท้ายแบบเดียวกับหน้าแชตจริง (ui/chat/Screen.tsx) ไม่งั้นวัดคนละอย่างกัน
    let i = 0;
    const timer = setInterval(() => {
      const target = (Date.now() - t0) / 1000 * cps;
      while (i < lines.length && answer.content.length < target) for (const e of reader.push(lines[i++]!)) applyEvent(answer, e);
      if (answer.content.length >= fixture.chars) while (i < lines.length) for (const e of reader.push(lines[i++]!)) applyEvent(answer, e);
      if (i < lines.length) return pacer.touch();
      clearInterval(timer); pacer.now();
      const js = meter(), ms = Date.now() - t0;
      void Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, mode === 'whole' ? answer.content : blocks.all().join('')).then(sha => {
        const ok = sha === fixture.sha256 && answer.done;
        report({ at: 'done', mode, calm, ok, chars: answer.content.length, events: reader.count, ms, flushes, slowFlush, blocks: mode === 'split' ? blocks.all().length : 1, js });
        setStatus(ok ? 'done ok' : 'done mismatch');
      });
    }, 30);
    stop.current = () => { clearInterval(timer); pacer.stop(); meter(); };
    setStatus('streaming'); report({ at: 'start', mode, calm, cps, history: count });
  }, [mode, cps, count, calm, rate]);

  useEffect(() => () => stop.current?.(), []);
  useEffect(() => {
    if (q.mode === 'whole' || q.mode === 'split') setMode(q.mode);
  }, [q.mode]);
  useEffect(() => {
    report({ at: 'ready', mode, items: past.length });
    if (q.auto !== '1') return;
    const t = setTimeout(play, 3000);
    return () => clearTimeout(t);
  }, [q.auto, play, mode, past]);

  const data = useMemo(() => live ? [...past, ...live.items] : past, [past, live]);
  const button = (label: string, on: boolean, press: () => void) => (
    <Pressable key={label} onPress={press} accessibilityRole="button" accessibilityState={{ selected: on }} style={[s.button, { borderColor: on ? c.accent : c.line }]}><Text style={{ color: c.ink, fontSize: 14 }}>{label}</Text></Pressable>
  );
  return (
    <View style={[s.page, { paddingTop: inset.top }]}>
      <View style={[s.bar, { borderColor: c.line }]}>
        {button('Whole', mode === 'whole', () => { setLive(null); setMode('whole'); })}
        {button('Split', mode === 'split', () => { setLive(null); setMode('split'); })}
        {button('Play', status === 'streaming', play)}
        <Text testID="lab-status" style={{ color: c.muted, fontSize: 13, flex: 1, textAlign: 'right' }}>{`${status} ${live?.chars ?? 0}`}</Text>
      </View>
      <FlashList ref={list} key={mode} data={data} renderItem={renderItem} keyExtractor={keyOf} getItemType={typeOf} maintainVisibleContentPosition={follow} {...rate.scroll} onScroll={e => { const n = e.nativeEvent; tail.scroll(n.contentSize.height, n.layoutMeasurement.height, n.contentOffset.y); rate.scroll.onScroll(e); }} onScrollBeginDrag={() => { tail.drag(); rate.scroll.onScrollBeginDrag(); }} onContentSizeChange={(_, h) => { if (tail.grew(h) && status === 'streaming') list.current?.scrollToEnd({ animated: false }); }} contentContainerStyle={{ padding: 16, paddingBottom: inset.bottom + 24 }} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: 1 },
  button: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderWidth: 1, borderRadius: 999, justifyContent: 'center' },
  ask: { alignSelf: 'flex-end', maxWidth: '86%', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginVertical: 10 },
  askText: { fontSize: 16, lineHeight: 26 },
  say: { paddingBottom: 12 },
});
