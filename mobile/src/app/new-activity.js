import { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { ArrChips, Button, DateField, TimeField } from '@/components/ui';
import { DOW, DOW_NAMES, KidToggles, Toggle, f } from '@/components/activities';
import { card, readable } from '@/lib/theme';
import { mySide } from '@shared/arrangements';

// Add sheet for Activities. `arr` is the list's selection ('all' or an id);
// the arrangement picker offers whichever of those this account can edit.
export default function NewActivity() {
  const params = useLocalSearchParams();
  const { arrangements, me, refresh } = useStore();
  const shown = params.arr && params.arr !== 'all' ? arrangements.filter(a => a.id === params.arr) : arrangements;
  const editable = shown.filter(a => mySide(a, me?.id));

  const [arrId, setArrId] = useState(editable[0]?.id);
  const [kind, setKind] = useState('once');   // 'once' | 'recurring'
  const [name, setName] = useState('');
  const [kids, setKids] = useState([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [days, setDays] = useState([]);
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const arr = editable.find(a => a.id === arrId) || editable[0];
  const once = kind === 'once';

  if (!arr) return <Text style={[f.hint, { padding: 16 }]}>You can&apos;t add activities here.</Text>;

  async function add() {
    if (!name.trim() || !start || (!once && !end)) {
      Alert.alert(once ? 'Name and date are required.' : 'Name, start, and end dates are required.'); return;
    }
    if (!once && end < start) { Alert.alert('The end date can’t be before the start.'); return; }
    if (!once && !days.length) { Alert.alert('Pick at least one weekday for a recurring activity.'); return; }
    setBusy(true);
    const { error } = await supabase.from('activities').insert({
      arrangement_id: arr.id, name: name.trim(), child_ids: kids,
      start_date: start, end_date: once ? start : end, days: once ? [] : days,
      time: time || null, location: location.trim() || null, created_by: me.id,
    });
    setBusy(false);
    if (error) { Alert.alert("Couldn't save", error.message); return; }
    refresh();
    router.back();
  }

  const toggleDay = i => setDays(v => (v.includes(i) ? v.filter(x => x !== i) : [...v, i]));

  return (
    <ScrollView contentContainerStyle={[f.content, readable]} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
      <ArrChips arrangements={editable} value={arr.id} onChange={id => { setArrId(id); setKids([]); }} />
      <View style={[card, { gap: 8 }]}>
        <Text style={f.label}>What kind?</Text>
        <View style={f.row}>
          <Toggle on={once} label="One-time" onPress={() => setKind('once')} />
          <Toggle on={!once} label="Repeats weekly" onPress={() => setKind('recurring')} />
        </View>
        <Text style={f.hint}>
          {once ? 'A game, concert, appointment — anything that happens on one day.'
            : 'Practices, lessons, camps — pick the weekdays and the season they run.'}
        </Text>

        <Text style={[f.label, { marginTop: 6 }]}>{once ? 'Event name' : 'Activity name'}</Text>
        <TextInput style={f.input} value={name} onChangeText={setName} placeholderTextColor="#9aa3b2"
          placeholder={once ? 'e.g. Championship game, dentist appointment' : 'e.g. Soccer practice'} />

        {arr.children.length > 0 && (
          <>
            <Text style={[f.label, { marginTop: 6 }]}>Which children?</Text>
            <KidToggles kids={arr.children} value={kids} onChange={setKids} />
          </>
        )}

        {once ? (
          <>
            <Text style={[f.label, { marginTop: 6 }]}>Date</Text>
            <DateField value={start} onChange={setStart} addLabel="Choose date" />
          </>
        ) : (
          <>
            <Text style={[f.label, { marginTop: 6 }]}>Season starts</Text>
            <DateField value={start} onChange={v => { setStart(v); if (end && end < v) setEnd(v); }} addLabel="Choose date" />
            <Text style={[f.label, { marginTop: 6 }]}>Season ends</Text>
            <DateField value={end} onChange={setEnd} addLabel="Choose date" minimumDate={start || undefined} />
            <Text style={[f.label, { marginTop: 6 }]}>Repeats on</Text>
            <View style={f.row}>
              {DOW.map((d, i) => (
                <Toggle key={i} on={days.includes(i)} label={d} accessibilityLabel={DOW_NAMES[i]} onPress={() => toggleDay(i)} />
              ))}
            </View>
          </>
        )}

        <Text style={[f.label, { marginTop: 6 }]}>Time</Text>
        <TimeField value={time} onChange={setTime} optional />
        <Text style={[f.label, { marginTop: 6 }]}>Location</Text>
        <TextInput style={f.input} value={location} onChangeText={setLocation}
          placeholder="e.g. Riverside Park" placeholderTextColor="#9aa3b2" />
      </View>
      <Button title={busy ? 'Saving…' : once ? 'Add event' : 'Add activity'} disabled={busy} onPress={add} />
    </ScrollView>
  );
}
