import { useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, LayoutGrid, List, Moon as MoonIcon } from 'lucide-react-native';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, Pill, confirm } from '@/components/ui';
import { DayRow } from '@/components/days';
import Moon, { phaseLabel, phaseOn } from '@/components/Moon';
import { C, ui, page, sideTone, T, themed, useTheme } from '@/lib/theme';
import { useWide } from '@/lib/layout';
import { ds, todayStr, addDays, fmt, daySummary, isTransfer } from '@shared/custody';
import { sideName, mySide, kidName, arrName } from '@shared/arrangements';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Grid, phases or list, remembered like the web's fp_calview
const VIEW_KEY = 'fp_calview';
const VIEWS = ['grid', 'phases', 'list'];
function savedView() {
  try { const v = localStorage.getItem(VIEW_KEY); return VIEWS.includes(v) ? v : 'grid'; } catch { return 'grid'; }
}

export default function CalendarScreen() {
  useTheme();
  const store = useStore();
  const { arrangements, me, loading, refresh } = store;
  const [sel, setSel] = useState('all');
  const now = new Date();
  const [ym, setYm] = useState([now.getFullYear(), now.getMonth()]);
  const [showAllDevs, setShowAllDevs] = useState(false);
  const [view, setView] = useState(savedView);
  const wide = useWide();
  function switchView(v) { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch {} }

  if (!me) return null;
  if (!arrangements.length) {
    return <SafeAreaView style={s.screen}><Text style={[s.muted, { padding: 16 }]}>No arrangements yet.</Text></SafeAreaView>;
  }
  const readOnly = arrangements.every(a => !mySide(a, me.id));
  const active = sel === 'all' ? null : arrangements.find(a => a.id === sel);
  const shown = active ? [active] : arrangements;
  const tod = todayStr();
  const tonight = phaseOn(shown, tod);

  // One lane per arrangement shown: who has its kids that day and, on a
  // switch day, who had them the day before.
  function lanesFor(d) {
    return shown.map(a => {
      const who = daySummary(a.schedule, a.deviations, a.children, d);
      const from = isTransfer(a.schedule, a.deviations, a.children, d)
        ? daySummary(a.schedule, a.deviations, a.children, addDays(d, -1)) : null;
      return { arr: a, who, from: from !== who ? from : null };
    });
  }
  function spokenLane({ arr, who, from }) {
    const text = !who ? null
      : who === 'mix' ? (from ? 'some kids switch homes' : 'kids split between homes')
      : !from ? `with ${sideName(arr, who)}`
      : from === 'mix' ? `switch to ${sideName(arr, who)}`
      : `switch from ${sideName(arr, from)} to ${sideName(arr, who)}`;
    return text && (shown.length > 1 ? `${arrName(arr)} ${text}` : text);
  }

  const [y, m] = ym;
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
  const cells = [...Array(weeks * 7)].map((_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    return { date: ds(d), num: d.getDate(), other: d.getMonth() !== m };
  });
  const shift = n => { const d = new Date(y, m + n, 1); setYm([d.getFullYear(), d.getMonth()]); };

  const pending = shown.flatMap(a => a.deviations.filter(d => d.status === 'proposed').map(d => ({ ...d, arr: a })));
  const decided = shown.flatMap(a => a.deviations.filter(d => d.status !== 'proposed').map(d => ({ ...d, arr: a })))
    .sort((p, q) => (p.start_date < q.start_date ? 1 : -1));
  const recent = decided.filter(d => d.end_date >= addDays(tod, -60));
  const visible = showAllDevs ? decided : recent;

  async function decide(dev, status) {
    let decision_note = null;
    if (status === 'declined') {
      const who = sideName(dev.arr, mySide(dev.arr, dev.proposed_by) || 'h');
      const r = await declineReason(who);
      if (r === false) return;
      decision_note = r;
    }
    const { error } = await supabase.from('deviations')
      .update({ status, decided_by: me.id, decision_note }).eq('id', dev.id);
    if (error) Alert.alert("Couldn't update proposal", error.message);
    refresh();
  }
  async function withdraw(dev) {
    if (!(await confirm('Withdraw this proposal?', 'The other home will no longer see it.', 'Withdraw'))) return;
    const { error } = await supabase.from('deviations').delete().eq('id', dev.id);
    if (error) Alert.alert("Couldn't withdraw", error.message);
    refresh();
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[s.content, page]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        <View style={s.titleRow}>
          <Text style={s.h1}>Calendar</Text>
          {!readOnly && <Button small title="+ Propose change"
            onPress={() => router.push({ pathname: '/propose', params: { date: tod, arr: active?.id || '' } })} />}
        </View>
        <View style={s.filterRow}>
          <View style={s.chipsBox}><ArrChips arrangements={arrangements} value={sel} onChange={setSel} withAll /></View>
          <View style={s.toggle}>
            <ToggleBtn on={view === 'grid'} label="Month grid" onPress={() => switchView('grid')} Icon={LayoutGrid} />
            <ToggleBtn on={view === 'phases'} label="Moon phases" onPress={() => switchView('phases')} Icon={MoonIcon} />
            <ToggleBtn on={view === 'list'} label="List view" onPress={() => switchView('list')} Icon={List} />
          </View>
        </View>

        {pending.length > 0 && (
          <View style={[ui.card, s.banner]}>
            {pending.map(d => {
              const myS = mySide(d.arr, me.id);
              const propS = mySide(d.arr, d.proposed_by);
              const canDecide = myS && myS !== propS; // only the other home decides (RLS agrees)
              const otherHome = sideName(d.arr, propS === 'h' ? 'c' : 'h');
              return (
                <View key={d.id} style={{ gap: 8 }}>
                  <Text style={s.body}>
                    <Text style={s.b}>Proposed: </Text>kids with <Text style={s.b}>{sideName(d.arr, d.who)}</Text>{' '}
                    {fmt(d.start_date)}{d.end_date !== d.start_date ? ` – ${fmt(d.end_date)}` : ''}
                    {d.child_ids?.length ? ` (${d.child_ids.map(id => kidName(d.arr, id)).join(', ')})` : ''}
                    {d.note ? ` · ${d.note}` : ''}
                  </Text>
                  {canDecide && (
                    <View style={s.row}>
                      <Button small tone="green" title="Accept" onPress={() => decide(d, 'accepted')} />
                      <Button small tone="red" title="Decline" onPress={() => decide(d, 'declined')} />
                    </View>
                  )}
                  {d.proposed_by === me.id && (
                    <View style={s.row}>
                      <Text style={s.muted}>Waiting for {otherHome}</Text>
                      <Button small tone="subtle" title="Withdraw" onPress={() => withdraw(d)} />
                    </View>
                  )}
                  {!canDecide && d.proposed_by !== me.id && <Text style={s.muted}>Awaiting {otherHome}</Text>}
                </View>
              );
            })}
          </View>
        )}

        <View style={ui.card}>
          <View style={s.monthHead}>
            <Text style={s.month}>{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
            <View style={s.row}>
              <Pressable onPress={() => shift(-1)} hitSlop={8} accessibilityLabel="Previous month" style={s.nav}>
                <ChevronLeft size={20} color={C.ink} />
              </Pressable>
              <Pressable onPress={() => setYm([now.getFullYear(), now.getMonth()])} hitSlop={8} style={s.nav}>
                <Text style={s.navText}>Today</Text>
              </Pressable>
              <Pressable onPress={() => shift(1)} hitSlop={8} accessibilityLabel="Next month" style={s.nav}>
                <ChevronRight size={20} color={C.ink} />
              </Pressable>
            </View>
          </View>
          {view === 'grid' ? <>
          <View style={s.grid}>
            {DOW.map((d, i) => <Text key={i} style={s.dow}>{d}</Text>)}
            {cells.map((c, i) => {
              const lanes = lanesFor(c.date);
              const comments = shown.reduce((n, a) => n + (a.day_comments || []).filter(x => x.date === c.date).length, 0);
              const isToday = c.date === tod;
              const spoken = [fmt(c.date, { weekday: 'long', month: 'long', day: 'numeric' }), ...lanes.map(spokenLane),
                comments > 0 && `${comments} comment${comments === 1 ? '' : 's'}`].filter(Boolean).join(', ');
              const solo = shown.length === 1 && lanes[0].who && lanes[0].who !== 'mix' ? lanes[0].who : null;
              return (
                <Pressable key={c.date} style={s.cellWrap} accessibilityRole="button" accessibilityLabel={spoken}
                  onPress={() => router.push({ pathname: '/day/[date]', params: { date: c.date, arr: sel } })}>
                  <View style={[s.cell, wide && shown.length === 1 && s.cellWide, c.other && s.otherMonth]}>
                    <DateMark num={c.num} today={isToday} phase={tonight} comments={comments} />
                    {wide && solo && (
                      <Text style={[s.who, { color: sideTone(solo).text }]} numberOfLines={1}>{sideName(shown[0], solo)}</Text>
                    )}
                  </View>
                  {lanes.map((l, j) => <Lane key={l.arr.id} {...l} count={lanes.length} index={j}
                    first={i % 7 === 0} last={i % 7 === 6} style={c.other && s.otherLane} />)}
                </Pressable>
              );
            })}
          </View>
          <View style={s.legend}>
            <Legend who="h" label={shown.length === 1 ? `With ${sideName(shown[0], 'h')}` : 'Home'} />
            <Legend who="c" label={shown.length === 1 ? `With ${sideName(shown[0], 'c')}` : 'Away'} />
            <Legend who="c" from="h" label="Switch day" />
            <View style={s.row}><View style={[s.commentDot, s.dotInline]} /><Text style={s.small}>Comments</Text></View>
          </View>
          {shown.length > 1 && (
            <Text style={[s.small, { marginTop: 6 }]}>
              {shown.length === 2 ? `Top line ${arrName(shown[0])}, bottom line ${arrName(shown[1])}`
                : `Lines from the top: ${shown.map(arrName).join(', ')}`}
            </Text>
          )}
          </> : view === 'phases' ? <>
          <View style={s.grid}>
            {DOW.map((d, i) => <Text key={i} style={s.dow}>{d}</Text>)}
            {cells.map(c => {
              const ph = phaseOn(shown, c.date);
              const comments = shown.reduce((n, a) => n + (a.day_comments || []).filter(x => x.date === c.date).length, 0);
              const spoken = [fmt(c.date, { weekday: 'long', month: 'long', day: 'numeric' }),
                ph.total > 0 && phaseLabel(ph.home, ph.total).toLowerCase(),
                comments > 0 && `${comments} comment${comments === 1 ? '' : 's'}`].filter(Boolean).join(', ');
              return (
                <Pressable key={c.date} style={s.cellWrap} accessibilityRole="button" accessibilityLabel={spoken}
                  onPress={() => router.push({ pathname: '/day/[date]', params: { date: c.date, arr: sel } })}>
                  <View style={[s.cell, s.phaseCell, wide && s.phaseCellWide, c.other && s.otherMonth]}>
                    <DateMark num={c.num} today={c.date === tod} comments={comments} />
                    {ph.total > 0 && <Moon size={wide ? 28 : 22} frac={ph.home / ph.total} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {tonight.total > 0 ? (
            <View style={s.legend}>
              <PhaseKey frac={1} label="Full house" />
              <PhaseKey frac={0.5} label="Some kids home" />
              <PhaseKey frac={0} label="Quiet night" />
              <View style={s.row}><View style={[s.commentDot, s.dotInline]} /><Text style={s.small}>Comments</Text></View>
            </View>
          ) : <Text style={[s.small, { marginTop: 12 }]}>Add kids in Settings to see each night’s phase.</Text>}
          </> : (
            <View>
              {[...Array(new Date(y, m + 1, 0).getDate())].map((_, i) => {
                const d = ds(new Date(y, m, i + 1));
                return <DayRow key={d} date={d} arrangements={shown} today={d === tod} rule={i > 0} places
                  onPress={() => router.push({ pathname: '/day/[date]', params: { date: d, arr: sel } })} />;
              })}
            </View>
          )}
        </View>

        <View style={ui.card}>
          <View style={s.monthHead}>
            <Text style={s.h2}>Schedule changes</Text>
            {decided.length > recent.length && (
              <Pressable onPress={() => setShowAllDevs(v => !v)} hitSlop={8}>
                <Text style={s.link}>{showAllDevs ? 'Recent only' : `Show all (${decided.length})`}</Text>
              </Pressable>
            )}
          </View>
          {!visible.length && (
            <Text style={s.muted}>{decided.length ? 'None recently. Older ones are under "Show all".' : 'No changes. The regular pattern applies.'}</Text>
          )}
          {visible.map((d, i) => (
            <View key={d.id} style={[s.devRow, i > 0 && s.rule]}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={s.dates}>{fmt(d.start_date)}{d.end_date !== d.start_date ? ` – ${fmt(d.end_date)}` : ''}</Text>
                <Pill side={d.status}>{d.status}</Pill>
              </View>
              <View style={s.row}>
                <Pill side={d.who}>{sideName(d.arr, d.who)}</Pill>
                <Text style={s.small}>{d.child_ids?.length ? d.child_ids.map(id => kidName(d.arr, id)).join(', ') : 'All kids'}</Text>
              </View>
              {(d.note || d.decision_note) && (
                <Text style={s.small}>{[d.note, d.decision_note && `${d.status}: ${d.decision_note}`].filter(Boolean).join(' · ')}</Text>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// iOS can ask for an optional reason inline; elsewhere just confirm.
function declineReason(who) {
  const msg = `${who} will be notified. A short reason helps them know what to propose instead.`;
  if (Platform.OS === 'ios') {
    return new Promise(resolve => Alert.prompt('Decline this proposal?', msg, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Decline', style: 'destructive', onPress: t => resolve(t?.trim() || null) },
    ], 'plain-text', '', 'default'));
  }
  return confirm('Decline this proposal?', msg, 'Decline').then(ok => (ok ? null : false));
}

function ToggleBtn({ on, label, onPress, Icon }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected: on }} hitSlop={4} style={[s.toggleBtn, on && s.toggleOn]}>
      <Icon size={16} color={on ? C.accentInk : C.muted} />
    </Pressable>
  );
}

// The date at the top of a grid cell. Today sits on a moon at tonight's
// phase, the one moon the lanes view shows. The number is navy on a mostly
// bright moon and white on a mostly dark one, with a halo of the other color
// so it still reads where it crosses the shadow's edge.
function DateMark({ num, today, phase, comments }) {
  const moon = today && phase?.total > 0;
  const bright = moon && phase.home / phase.total >= 0.5;
  return (
    <View style={[s.dnumWrap, today && !moon && s.today, moon && s.moonWrap]}>
      {moon && <View style={s.todayMoon}><Moon size={MOON} frac={phase.home / phase.total} /></View>}
      <Text style={[s.dnum, today && { color: C.white }, moon && s.onMoon, bright && s.onBright]}>{num}</Text>
      {comments > 0 && <View style={s.commentDot} />}
    </View>
  );
}

function PhaseKey({ frac, label }) {
  return (
    <View style={s.row}>
      <Moon size={14} frac={frac} />
      <Text style={s.small}>{label}</Text>
    </View>
  );
}

// Each arrangement is a lane along the bottom of the grid that runs unbroken
// through the week, colored by the home that has the kids. On a switch day
// the lane changes color halfway across, so a hand-off reads like a timeline.
function Fill({ who, style }) {
  if (who === 'mix') {
    return (
      <View style={[style, { gap: 1 }]}>
        <View style={[s.fill, { backgroundColor: sideTone('h').bar }]} />
        <View style={[s.fill, { backgroundColor: sideTone('c').bar }]} />
      </View>
    );
  }
  return <View style={[style, { backgroundColor: who ? sideTone(who).bar : 'transparent' }]} />;
}

// Lanes are placed by absolute offsets rather than a flex gap, so every cell
// rounds them to the same pixels and a lane never steps between days.
function Lane({ who, from, count, index = 0, first, last, inline, style }) {
  const height = count === 1 ? 6 : count === 2 ? 5 : 4;
  const place = inline ? { height } : { height, bottom: LANE_BOTTOM + (count - 1 - index) * (height + 2) };
  const box = [s.lane, !inline && s.laneAbs, place, first && s.laneStart, last && s.laneEnd, style];
  if (!from) return <Fill who={who} style={box} />;
  return (
    <View style={[...box, s.laneSplit]} needsOffscreenAlphaCompositing={!!style}>
      <Fill who={from} style={s.fill} />
      <Fill who={who} style={[s.fill, s.overlap]} />
    </View>
  );
}

function Legend({ who, from, label }) {
  return (
    <View style={s.row}>
      <View style={[s.swatch, from && { width: 30 }]}>
        <Lane who={who} from={from} count={1} first last inline />
      </View>
      <Text style={s.small}>{label}</Text>
    </View>
  );
}

const LANE_BOTTOM = 16;
const MOON = 26;

const s = themed(() => ({
  screen: { flex: 1, backgroundColor: C.paper },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  h1: { ...T.h1, color: C.ink },
  h2: { ...T.eyebrow, color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  // Kids chips scroll sideways; the view picker stays pinned on the right
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chipsBox: { flex: 1, minWidth: 0 },
  banner: { backgroundColor: C.meSofter, borderColor: C.paleMoon, borderWidth: 1, gap: 14 },
  body: { ...T.body, color: C.ink },
  b: { fontWeight: '700', color: C.ink },
  dates: { ...T.title, color: C.ink },
  muted: { ...T.body, color: C.muted },
  small: { ...T.meta, color: C.muted },
  link: { ...T.control, color: C.slateBlue },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  month: { ...T.h2, color: C.ink },
  nav: { paddingHorizontal: 6, paddingVertical: 4 },
  navText: { ...T.control, color: C.slateBlue },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dow: { ...T.tag, color: C.muted, width: '14.2857%', textAlign: 'center', paddingBottom: 6 },
  cellWrap: { width: '14.2857%' },
  cell: { height: 62, alignItems: 'center', paddingTop: 6, gap: 4 },
  cellWide: { height: 84 },
  otherMonth: { opacity: 0.35 },
  // Faded lanes don't overlap, or the overlap would show as a darker tick
  otherLane: { opacity: 0.35, left: 0, right: 0 },
  who: { ...T.tiny, color: C.slateBlue, paddingHorizontal: 4 },
  // Today: the date in a filled circle, as Apple Calendar marks it
  dnumWrap: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  today: { backgroundColor: C.midNavy },
  moonWrap: { width: MOON, height: MOON, borderRadius: MOON / 2, marginTop: -2, marginBottom: -2 },
  todayMoon: { position: 'absolute', top: 0, left: 0 },
  onMoon: { fontWeight: '800', textShadowColor: C.navy, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  onBright: { color: C.navy, textShadowColor: C.fullMoon },
  phaseCell: { height: 66 },
  phaseCellWide: { height: 82 },
  dnum: { ...T.label, color: C.ink },
  // Lanes touch from cell to cell; only the week's first and last days round off
  lane: { overflow: 'hidden' },
  // A half-point overlap hides the hairline seams that fractional cell widths leave
  laneAbs: { position: 'absolute', left: -0.5, right: -0.5 },
  laneSplit: { flexDirection: 'row' },
  laneStart: { marginLeft: 3, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  laneEnd: { marginRight: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  fill: { flex: 1 },
  overlap: { marginLeft: -0.5 },
  // Comments: a small dot at the date's shoulder, like an unread badge
  commentDot: { position: 'absolute', top: 1, right: -5, width: 6, height: 6, borderRadius: 3, backgroundColor: C.slateBlue },
  dotInline: { position: 'relative', top: 0, right: 0 },
  toggle: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 8, padding: 2 },
  toggleBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 },
  toggleOn: { backgroundColor: C.card },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  swatch: { width: 20 },
  devRow: { paddingVertical: 10, gap: 5 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
}));
