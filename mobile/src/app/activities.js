import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, confirm } from '@/components/ui';
import { describeActivity } from '@/components/activities';
import { C, ui, readable, T, themed, useTheme } from '@/lib/theme';
import { todayStr } from '@shared/custody';
import { mySide, kidName, arrName } from '@shared/arrangements';
import { EndSpacer } from '@/components/EndSpacer';
import { SwipeRow } from '@/components/SwipeRow';

export default function Activities() {
  useTheme();
  const { loading, arrangements, me, refresh } = useStore();
  const [sel, setSel] = useState(null);
  if (!me) return null;
  if (!arrangements.length) return <Text style={s.empty}>No arrangements yet.</Text>;

  const selected = sel ?? (arrangements.length > 1 ? 'all' : arrangements[0].id);
  const active = selected === 'all' ? null : (arrangements.find(a => a.id === selected) || arrangements[0]);
  const shown = active ? [active] : arrangements;
  // Arrangements this account can add to; the add sheet picks among them
  const editable = shown.filter(a => mySide(a, me.id));
  const labelArr = !active && arrangements.length > 1;

  // Upcoming/active first (soonest on top); finished ones sink to the
  // bottom, most recently ended first
  const tod = todayStr();
  const sorted = shown
    .flatMap(a => (a.activities || []).map(act => ({ ...act, arr: a, past: act.end_date < tod })))
    .sort((x, y) => {
      if (x.past !== y.past) return x.past ? 1 : -1;
      if (x.past) return x.end_date < y.end_date ? 1 : -1;
      return (x.start_date + (x.time || '99')) < (y.start_date + (y.time || '99')) ? -1 : 1;
    });

  async function remove(act) {
    if (!(await confirm('Delete this activity?', `${act.name} and all its calendar entries will be removed.`))) return;
    const { error } = await supabase.from('activities').delete().eq('id', act.id);
    if (error) Alert.alert("Couldn't delete", error.message);
    refresh();
  }

  return (
    <ScrollView contentContainerStyle={[s.content, readable]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <ArrChips arrangements={arrangements} value={selected} onChange={setSel} withAll />
      <View style={[ui.card, { gap: 4 }]}>
        <View style={s.head}>
          <Text style={s.h2}>{active ? `${arrName(active)}'s activities` : 'All activities'}</Text>
          {editable.length > 0 && (
            <Button small title="+ Add"
              onPress={() => router.push({ pathname: '/new-activity', params: { arr: active ? active.id : 'all' } })} />
          )}
        </View>
        {!sorted.length && (
          <Text style={s.muted}>
            Nothing scheduled yet{editable.length ? ' — add a practice season or a one-time event to get it on the calendar' : ''}.
          </Text>
        )}
        {sorted.map((act, i) => (
          <SwipeRow key={act.id} onDelete={editable.includes(act.arr) ? () => remove(act) : null}
            style={[s.row, i > 0 && s.divider, act.past && { opacity: 0.55 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.title}>{act.name}</Text>
              <Text style={s.meta}>
                {describeActivity(act)}
                {act.child_ids?.length > 0 && ` · ${act.child_ids.map(id => kidName(act.arr, id)).join(', ')}`}
                {labelArr && ` · ${arrName(act.arr)}`}
              </Text>
            </View>
          </SwipeRow>
        ))}
      </View>
      <Text style={s.hint}>
        Activities show up on the calendar and in day details on the days they happen, and in your calendar feed. Swipe one left to delete it.
      </Text>
      <EndSpacer />
    </ScrollView>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  empty: { ...T.body, color: C.muted, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 },
  h2: { ...T.h2, color: C.ink, flex: 1 },
  muted: { ...T.body, color: C.muted },
  hint: { ...T.meta, color: C.muted, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  title: { ...T.title, color: C.ink },
  meta: { ...T.meta, color: C.muted },
}));
