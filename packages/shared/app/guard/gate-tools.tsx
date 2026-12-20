import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { GUARD_COLORS } from '@/constants/guardTheme';
import { t } from '@/utils/i18n';
import {
  gateOpsService, UTILITY_VEHICLE_TYPES,
  type AdmittedGuest, type AmenityEntry, type GroupEntry, type InsideVisitor, type MaterialPass, type PlateHit,
  type ResidentIdentity, type UtilityVehicle,
} from '@/services/gateOpsService';

type Tab = 'guest' | 'group' | 'material' | 'vehicle' | 'resident' | 'tower' | 'plate' | 'amenity';
const TABS: { id: Tab; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { id: 'guest', icon: 'key-outline', label: 'gate.tabGuest' },
  { id: 'group', icon: 'people-outline', label: 'gate.tabGroup' },
  { id: 'material', icon: 'cube-outline', label: 'gate.tabMaterial' },
  { id: 'vehicle', icon: 'water-outline', label: 'gate.tabVehicle' },
  { id: 'resident', icon: 'id-card-outline', label: 'gate.tabResident' },
  { id: 'tower', icon: 'business-outline', label: 'gate.tabTower' },
  { id: 'plate', icon: 'car-outline', label: 'gate.tabPlate' },
  { id: 'amenity', icon: 'tennisball-outline', label: 'gate.tabAmenity' },
];

function reason(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || t('gate.tryAgain');
}

export default function GateToolsScreen() {
  // Set when a guard scans a group invite on the Scan screen.
  const { groupCode } = useLocalSearchParams<{ groupCode?: string }>();
  const [tab, setTab] = useState<Tab>(groupCode ? 'group' : 'guest');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [code, setCode] = useState(groupCode ?? '');
  const [guest, setGuest] = useState<AdmittedGuest | null>(null);
  const [material, setMaterial] = useState<MaterialPass | null>(null);
  const [resident, setResident] = useState<ResidentIdentity | null>(null);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const [group, setGroup] = useState<GroupEntry | null>(null);
  const [waiting, setWaiting] = useState<InsideVisitor[]>([]);
  const [flatFilter, setFlatFilter] = useState('');
  const [hits, setHits] = useState<PlateHit[] | null>(null);
  const [amenityToday, setAmenityToday] = useState<AmenityEntry[]>([]);

  const [vehicles, setVehicles] = useState<UtilityVehicle[]>([]);
  const [vehicleType, setVehicleType] = useState<string>('WATER_TANKER');
  const [plate, setPlate] = useState('');
  const [driver, setDriver] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');

  const run = useCallback(async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (err) {
      setError(reason(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const loadVehicles = useCallback(() => run(async () => setVehicles(await gateOpsService.vehiclesInside())), [run]);
  useEffect(() => {
    if (tab === 'vehicle') void loadVehicles();
  }, [tab, loadVehicles]);

  const loadWaiting = useCallback(
    (flat?: string) => run(async () => setWaiting(await gateOpsService.awaitingTower(flat))),
    [run],
  );
  useEffect(() => {
    if (tab === 'tower') void loadWaiting();
  }, [tab, loadWaiting]);

  const loadAmenity = useCallback(
    () => run(async () => setAmenityToday(await gateOpsService.amenityToday())),
    [run],
  );
  useEffect(() => {
    if (tab === 'amenity') void loadAmenity();
  }, [tab, loadAmenity]);

  /** The guard takes a photo of each person let in; if the camera is declined the entry still goes through. */
  const admitGroupMember = (entry: GroupEntry, guestId: number) => run(async () => {
    let photo: string | undefined;
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.granted) {
        const captured = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.55, allowsEditing: false });
        if (!captured.canceled && captured.assets[0]?.base64) {
          photo = `data:image/jpeg;base64,${captured.assets[0].base64}`;
        }
      }
    } catch {
      photo = undefined;
    }
    setGroup(await gateOpsService.admitGroupGuest(entry.inviteId, guestId, photo));
    setNotice(t('gate.admitted'));
  });

  const switchTab = (next: Tab) => {
    setTab(next);
    setCode('');
    setGuest(null);
    setMaterial(null);
    setResident(null);
    setGroup(null);
    setHits(null);
    setFlatFilter('');
    setScanning(false);
    setError('');
    setNotice('');
  };

  const verifyResident = (value: string) => run(async () => {
    setScanning(false);
    setResident(await gateOpsService.verifyResident(value));
  });

  return (
    <SafeAreaView style={s.safe}>
      <Text style={s.title}>{t('gate.title')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabsScroll} contentContainerStyle={s.tabs}>
        {TABS.map((item) => (
          <TouchableOpacity key={item.id} style={[s.tab, tab === item.id && s.tabOn]} onPress={() => switchTab(item.id)}>
            <Ionicons name={item.icon} size={18} color={tab === item.id ? '#fff' : GUARD_COLORS.accentDark} />
            <Text style={[s.tabText, tab === item.id && s.tabTextOn]} numberOfLines={1}>{t(item.label)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
        {notice ? <Text style={s.notice}>{notice}</Text> : null}

        {(tab === 'guest' || tab === 'group' || tab === 'amenity' || tab === 'material' || (tab === 'resident' && !scanning)) && (
          <TextInput
            style={s.input} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false}
            placeholder={t('gate.codePlaceholder')} placeholderTextColor={COLORS.textMuted}
          />
        )}

        {tab === 'guest' && (
          <>
            <TouchableOpacity style={[s.button, (!code.trim() || busy) && s.off]} disabled={!code.trim() || busy}
              onPress={() => run(async () => {
                const admitted = await gateOpsService.admitGuest(code);
                setGuest(admitted);
                setNotice(t('gate.admitted'));
                setCode('');
              })}>
              <Text style={s.buttonText}>{t('gate.admit')}</Text>
            </TouchableOpacity>
            {guest && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{guest.guestName}</Text>
                <Text style={s.cardLine}>{[guest.residentName, guest.flatNumber].filter(Boolean).join(' · ')}</Text>
              </View>
            )}
          </>
        )}

        {tab === 'group' && (
          <>
            <TouchableOpacity style={[s.button, (!code.trim() || busy) && s.off]} disabled={!code.trim() || busy}
              onPress={() => run(async () => setGroup(await gateOpsService.lookupGroup(code)))}>
              <Text style={s.buttonText}>{t('gate.lookup')}</Text>
            </TouchableOpacity>
            {group && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{group.title}</Text>
                <Text style={s.cardLine}>{[group.hostName, group.flatNumber].filter(Boolean).join(' · ')}</Text>
                <Text style={s.status}>{group.checkedInCount}/{group.totalGuests} {t('gate.arrived')}</Text>
                {group.guests.map((member) => (
                  <View key={member.id} style={s.vehicleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardTitle}>{member.name}</Text>
                      {member.vehicleNumber ? <Text style={s.cardLine}>{member.vehicleNumber}</Text> : null}
                    </View>
                    {member.checkedIn ? (
                      <Text style={s.verified}>{t('gate.inside')}</Text>
                    ) : (
                      <TouchableOpacity style={[s.letIn, busy && s.off]} disabled={busy || group.status !== 'ACTIVE'}
                        onPress={() => admitGroupMember(group, member.id)}>
                        <Text style={s.buttonText}>{t('gate.letIn')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {tab === 'tower' && (
          <>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} value={flatFilter} onChangeText={setFlatFilter} autoCapitalize="characters"
                placeholder={t('gate.towerFilter')} placeholderTextColor={COLORS.textMuted} />
              <TouchableOpacity style={[s.button, busy && s.off]} disabled={busy} onPress={() => loadWaiting(flatFilter)}>
                <Text style={s.buttonText}>{t('gate.refresh')}</Text>
              </TouchableOpacity>
            </View>
            {busy && waiting.length === 0 ? <ActivityIndicator color={GUARD_COLORS.accent} /> : null}
            {!busy && waiting.length === 0 ? <Text style={s.cardLine}>{t('gate.nobodyWaiting')}</Text> : null}
            {waiting.map((v) => (
              <View key={v.id} style={s.vehicleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{v.visitorName}</Text>
                  <Text style={s.cardLine}>{[v.flatNumber, v.vehicleNumber].filter(Boolean).join(' · ')}</Text>
                </View>
                <TouchableOpacity style={[s.letIn, busy && s.off]} disabled={busy}
                  onPress={() => run(async () => {
                    await gateOpsService.confirmAtTower(v.id);
                    setNotice(t('gate.towerConfirmed'));
                    setWaiting(await gateOpsService.awaitingTower(flatFilter));
                  })}>
                  <Text style={s.buttonText}>{t('gate.arrivedHere')}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}

        {tab === 'plate' && (
          <>
            <TextInput style={s.input} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false}
              placeholder={t('gate.plateSearch')} placeholderTextColor={COLORS.textMuted} />
            <TouchableOpacity style={[s.button, (code.trim().length < 3 || busy) && s.off]} disabled={code.trim().length < 3 || busy}
              onPress={() => run(async () => setHits(await gateOpsService.searchPlate(code)))}>
              <Text style={s.buttonText}>{t('gate.search')}</Text>
            </TouchableOpacity>
            {hits && hits.length === 0 ? <Text style={s.cardLine}>{t('gate.noMatch')}</Text> : null}
            {(hits ?? []).map((h) => (
              <View key={`${h.id}-${h.vehicleNumber}`} style={s.card}>
                <Text style={s.cardTitle}>{h.vehicleNumber || h.name}</Text>
                <Text style={s.cardLine}>{[h.name, h.category, h.flatNumber].filter(Boolean).join(' · ')}</Text>
              </View>
            ))}
          </>
        )}

        {tab === 'amenity' && (
          <>
            <TouchableOpacity style={[s.button, (!code.trim() || busy) && s.off]} disabled={!code.trim() || busy}
              onPress={() => run(async () => {
                const found = await gateOpsService.amenityLookup(code);
                setAmenityToday((list) => [found, ...list.filter((x) => x.id !== found.id)]);
              })}>
              <Text style={s.buttonText}>{t('gate.lookup')}</Text>
            </TouchableOpacity>
            {busy && amenityToday.length === 0 ? <ActivityIndicator color={GUARD_COLORS.accent} /> : null}
            {!busy && amenityToday.length === 0 ? <Text style={s.cardLine}>{t('gate.noAmenity')}</Text> : null}
            {amenityToday.map((b) => (
              <View key={b.id} style={s.card}>
                <Text style={s.cardTitle}>{b.resourceName} · {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}</Text>
                <Text style={s.cardLine}>{[b.bookedBy, b.flatNumber, b.guests ? `${b.guests} ${t('gate.people')}` : null].filter(Boolean).join(' · ')}</Text>
                <Text style={s.cardLine}>{b.bookingNumber}</Text>
                {b.holdReason ? <Text style={s.status}>{b.holdReason}</Text> : null}
                <View style={s.row}>
                  {b.status === 'CHECKED_IN' ? (
                    <TouchableOpacity style={[s.exit, busy && s.off]} disabled={busy}
                      onPress={() => run(async () => {
                        await gateOpsService.amenityCheckOut(b.bookingNumber);
                        setNotice(t('gate.amenityLeft'));
                        setAmenityToday(await gateOpsService.amenityToday());
                      })}>
                      <Text style={s.exitText}>{t('gate.exit')}</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={[s.letIn, (!b.mayEnter || busy) && s.off]} disabled={!b.mayEnter || busy}
                      onPress={() => run(async () => {
                        await gateOpsService.amenityCheckIn(b.bookingNumber);
                        setNotice(t('gate.admitted'));
                        setAmenityToday(await gateOpsService.amenityToday());
                      })}>
                      <Text style={s.buttonText}>{t('gate.letIn')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </>
        )}

        {tab === 'material' && (
          <>
            <TouchableOpacity style={[s.button, (!code.trim() || busy) && s.off]} disabled={!code.trim() || busy}
              onPress={() => run(async () => setMaterial(await gateOpsService.lookupMaterialPass(code)))}>
              <Text style={s.buttonText}>{t('gate.lookup')}</Text>
            </TouchableOpacity>
            {material && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{material.direction === 'IN' ? t('gate.directionIn') : t('gate.directionOut')} · {material.description}</Text>
                {material.items ? <Text style={s.cardLine}>{material.items}</Text> : null}
                <Text style={s.cardLine}>{[material.requestedByName, material.flatNumber, material.expectedDate].filter(Boolean).join(' · ')}</Text>
                {material.vehicleNumber ? <Text style={s.cardLine}>{material.vehicleNumber}</Text> : null}
                <Text style={s.status}>{material.status}</Text>
                {material.status === 'APPROVED' && (
                  <TouchableOpacity style={[s.button, busy && s.off]} disabled={busy}
                    onPress={() => run(async () => {
                      setMaterial(await gateOpsService.clearMaterialPass(code));
                      setNotice(t('gate.materialCleared'));
                    })}>
                    <Text style={s.buttonText}>{t('gate.letThrough')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}

        {tab === 'resident' && (
          <>
            {scanning ? (
              permission?.granted ? (
                <CameraView
                  style={s.camera} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data }) => { if (!busy) void verifyResident(data); }}
                />
              ) : (
                <TouchableOpacity style={s.button} onPress={() => requestPermission()}>
                  <Text style={s.buttonText}>{t('gate.allowCamera')}</Text>
                </TouchableOpacity>
              )
            ) : (
              <TouchableOpacity style={[s.button, (!code.trim() || busy) && s.off]} disabled={!code.trim() || busy}
                onPress={() => verifyResident(code)}>
                <Text style={s.buttonText}>{t('gate.verify')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.link} onPress={() => { setScanning((on) => !on); setResident(null); }}>
              <Text style={s.linkText}>{scanning ? t('gate.stopScan') : t('gate.scanQr')}</Text>
            </TouchableOpacity>
            {resident && (
              <View style={s.card}>
                <Text style={s.cardTitle}>{resident.fullName}</Text>
                <Text style={s.cardLine}>{[resident.tower, resident.flatNumber].filter(Boolean).join(' ')}</Text>
                <Text style={s.verified}>{t('gate.verified')}</Text>
              </View>
            )}
          </>
        )}

        {tab === 'vehicle' && (
          <>
            <View style={s.chips}>
              {UTILITY_VEHICLE_TYPES.map((type) => (
                <TouchableOpacity key={type} style={[s.chip, vehicleType === type && s.chipOn]} onPress={() => setVehicleType(type)}>
                  <Text style={[s.chipText, vehicleType === type && s.chipTextOn]}>{t(`gate.type.${type}`)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={s.input} value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder={t('gate.plate')} placeholderTextColor={COLORS.textMuted} />
            <TextInput style={s.input} value={driver} onChangeText={setDriver} placeholder={t('gate.driver')} placeholderTextColor={COLORS.textMuted} />
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder={t('gate.quantity')} placeholderTextColor={COLORS.textMuted} />
              <TextInput style={[s.input, { flex: 1 }]} value={unit} onChangeText={setUnit} placeholder={t('gate.unit')} placeholderTextColor={COLORS.textMuted} />
            </View>
            <TouchableOpacity style={[s.button, (!plate.trim() || busy) && s.off]} disabled={!plate.trim() || busy}
              onPress={() => run(async () => {
                const qty = quantity.trim() ? Number(quantity) : undefined;
                await gateOpsService.logVehicleEntry({
                  vehicleType, vehicleNumber: plate, driverName: driver || undefined,
                  quantity: qty !== undefined && Number.isFinite(qty) ? qty : undefined, unit: unit || undefined,
                });
                setPlate(''); setDriver(''); setQuantity(''); setUnit('');
                setNotice(t('gate.vehicleLogged'));
                setVehicles(await gateOpsService.vehiclesInside());
              })}>
              <Text style={s.buttonText}>{t('gate.logEntry')}</Text>
            </TouchableOpacity>

            <Text style={s.section}>{t('gate.insideNow')}</Text>
            {busy && vehicles.length === 0 ? <ActivityIndicator color={GUARD_COLORS.accent} /> : null}
            {!busy && vehicles.length === 0 ? <Text style={s.cardLine}>{t('gate.noVehicles')}</Text> : null}
            {vehicles.map((v) => (
              <View key={v.id} style={s.vehicleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{v.vehicleNumber}</Text>
                  <Text style={s.cardLine}>{t(`gate.type.${v.vehicleType}`)}{v.driverName ? ` · ${v.driverName}` : ''}</Text>
                </View>
                <TouchableOpacity style={s.exit} disabled={busy}
                  onPress={() => run(async () => {
                    await gateOpsService.logVehicleExit(v.id);
                    setNotice(t('gate.vehicleLeft'));
                    setVehicles(await gateOpsService.vehiclesInside());
                  })}>
                  <Text style={s.exitText}>{t('gate.exit')}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text, padding: SPACING.md },
  tabsScroll: { flexGrow: 0 },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: SPACING.md },
  tab: { minWidth: 92, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderRadius: RADIUS.md, backgroundColor: GUARD_COLORS.accentLight },
  tabOn: { backgroundColor: GUARD_COLORS.accent },
  tabText: { fontSize: 11, fontWeight: '700', color: GUARD_COLORS.accentDark },
  tabTextOn: { color: '#fff' },
  body: { padding: SPACING.md, gap: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, fontSize: 15, color: COLORS.text },
  row: { flexDirection: 'row', gap: 8 },
  button: { backgroundColor: GUARD_COLORS.accent, borderRadius: RADIUS.md, padding: 14, alignItems: 'center' },
  off: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  link: { alignItems: 'center', padding: 8 },
  linkText: { color: GUARD_COLORS.accentDark, fontWeight: '700' },
  camera: { height: 280, borderRadius: RADIUS.md, overflow: 'hidden' },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.md, padding: 14, gap: 4, borderWidth: 1, borderColor: COLORS.border },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  cardLine: { fontSize: 13, color: COLORS.textMuted },
  status: { fontSize: 12, fontWeight: '800', color: GUARD_COLORS.accentDark, marginTop: 4 },
  verified: { color: '#059669', fontWeight: '800', marginTop: 4 },
  error: { color: '#B91C1C', backgroundColor: '#FEE2E2', padding: 10, borderRadius: RADIUS.md },
  notice: { color: '#065F46', backgroundColor: '#D1FAE5', padding: 10, borderRadius: RADIUS.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.border },
  chipOn: { backgroundColor: GUARD_COLORS.accent, borderColor: GUARD_COLORS.accent },
  chipText: { fontSize: 12, color: COLORS.text, fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  section: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: COLORS.border },
  letIn: { backgroundColor: GUARD_COLORS.accent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.md },
  exit: { backgroundColor: '#FEE2E2', paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.md },
  exitText: { color: '#B91C1C', fontWeight: '800' },
});
