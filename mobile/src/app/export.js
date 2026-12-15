import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui';
import { Group, f, optionRows } from '@/components/settings';
import { EndSpacer } from '@/components/EndSpacer';
import { SECTIONS, periodRange, recordsHtml, recordsTitle } from '@/lib/records';
import { C, readable, themed, useTheme } from '@/lib/theme';
import { arrName, mySide } from '@shared/arrangements';

const PERIODS = [['3m', 'Last 3 months'], ['12m', 'Last 12 months'], ['year', 'This year so far'], ['all', 'Everything']];

// Settings → Export records: a dated PDF of one arrangement, built on the
// phone (lib/records.js) and handed to the share sheet to save, print or send.
export default function ExportRecords() {
  useTheme();
  const { arrangements, me } = useStore();
  const mine = arrangements.filter(a => mySide(a, me?.id) || (a.arrangement_viewers || []).some(v => v.user_id === me?.id));
  const [arrId, setArrId] = useState(mine[0]?.id);
  const [period, setPeriod] = useState('12m');
  const [include, setInclude] = useState(['schedule', 'expenses', 'messages']);
  const [busy, setBusy] = useState(false);
  const arr = mine.find(a => a.id === arrId);
  if (!me || !arr) return null;

  const toggle = k => setInclude(cur => (cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]));
  const sw = { trackColor: { true: C.midNavy }, ios_backgroundColor: C.line };

  async function create() {
    setBusy(true);
    try {
      const [from, to] = periodRange(period, arr);
      const { uri } = await Print.printToFileAsync({
        html: recordsHtml({ arr, me, from, to, include }),
        margins: { left: 40, right: 40, top: 44, bottom: 44 },   // iOS ignores @page margins
      });
      // A readable file name in the share sheet, instead of the print UUID
      const out = new File(Paths.cache, `${recordsTitle(arrName(arr), to)}.pdf`);
      if (out.exists) out.delete();
      new File(uri).move(out);
      await Sharing.shareAsync(out.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Records' });
    } catch (e) {
      Alert.alert("Couldn't create the PDF", e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[s.content, readable]}>
      <Text style={f.muted}>
        A dated copy of your records to save, print or share with a mediator. Every entry shows when
        it was made and by whom.
      </Text>
      {mine.length > 1 && <Group title="Arrangement">{optionRows(mine.map(a => [a.id, arrName(a)]), arrId, setArrId)}</Group>}
      <Group title="Period">{optionRows(PERIODS, period, setPeriod)}</Group>
      <Group title="Include">
        {SECTIONS.map(([k, label]) => (
          <View key={k} style={f.listRow}>
            <Text style={[f.rowTitle, { flex: 1 }]}>{label}</Text>
            <Switch {...sw} accessibilityLabel={label} value={include.includes(k)} onValueChange={() => toggle(k)} />
          </View>
        ))}
      </Group>
      <Button title={busy ? 'Creating…' : 'Create PDF'} disabled={busy || !include.length} onPress={create} />
      <EndSpacer />
    </ScrollView>
  );
}

const s = themed(() => ({
  content: { padding: 16, gap: 22, paddingBottom: 48 },
}));
