import { useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  branches: EducationRecord[];
  students: EducationRecord[];
}

export function EducationCampusPanel({ institutionId, branches, students }: Props) {
  const qc = useQueryClient();
  const bid = Number(branches[0]?.id ?? 0);
  const sid = Number(students[0]?.id ?? 0);

  const [bookTitle, setBookTitle] = useState('');
  const [loanBookId, setLoanBookId] = useState('');
  const [returnLoanId, setReturnLoanId] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [allocRoomId, setAllocRoomId] = useState('');
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [assignRouteId, setAssignRouteId] = useState('');
  const [vehId, setVehId] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorPurpose, setVisitorPurpose] = useState('');
  const [visitorId, setVisitorId] = useState('');
  const [invSku, setInvSku] = useState('');
  const [invName, setInvName] = useState('');
  const [canteenName, setCanteenName] = useState('');
  const [canteenPrice, setCanteenPrice] = useState('');
  const [canteenItemId, setCanteenItemId] = useState('');
  const [deviceCode, setDeviceCode] = useState('');
  const [credToken, setCredToken] = useState('');
  const [staffId, setStaffId] = useState('');
  const [salary, setSalary] = useState('');
  const [payrollMonth, setPayrollMonth] = useState('');
  const [runId, setRunId] = useState('');
  const [payoutRef, setPayoutRef] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');

  const booksQ = useQuery({ queryKey: ['education', institutionId, 'books'], queryFn: () => educationService.books(institutionId), enabled: institutionId > 0, retry: false });
  const roomsQ = useQuery({ queryKey: ['education', institutionId, 'rooms', bid], queryFn: () => educationService.hostelRooms(institutionId, bid), enabled: bid > 0, retry: false });
  const routesQ = useQuery({ queryKey: ['education', institutionId, 'routes'], queryFn: () => educationService.routes(institutionId), enabled: institutionId > 0, retry: false });
  const canteenQ = useQuery({ queryKey: ['education', institutionId, 'canteen'], queryFn: () => educationService.canteenItems(institutionId), enabled: institutionId > 0, retry: false });
  const payrollQ = useQuery({ queryKey: ['education', institutionId, 'payroll'], queryFn: () => educationService.payrollRuns(institutionId), enabled: institutionId > 0, retry: false });
  const hostelLeavesQ = useQuery({ queryKey: ['education', institutionId, 'hostel-leaves'], queryFn: () => educationService.hostelLeaves(institutionId), enabled: institutionId > 0, retry: false });
  const payrollLinesQ = useQuery({ queryKey: ['education', institutionId, 'payroll-lines', runId], queryFn: () => educationService.payrollLines(institutionId, Number(runId)), enabled: institutionId > 0 && Number(runId) > 0, retry: false });

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const addBook = useEducationMutation(() => educationService.addBook(institutionId, { title: bookTitle, copies: 1 }), 'Library book added.');
  const loanBook = useEducationMutation(() => educationService.issueBook(institutionId, Number(loanBookId), { studentId: sid, dueOn: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) }), 'Book loaned.');
  const returnBook = useEducationMutation(() => educationService.returnBook(institutionId, Number(returnLoanId)), 'Book returned.');
  const addRoom = useEducationMutation(() => educationService.createRoom(institutionId, { branchId: bid, building, roomNumber, capacity: 2 }), 'Hostel room added.');
  const allocBed = useEducationMutation(() => educationService.allocateBed(institutionId, Number(allocRoomId), sid), 'Bed allocated.');
  const addRoute = useEducationMutation(() => educationService.createRoute(institutionId, { branchId: bid, code: routeCode, name: routeName }), 'Transport route created.');
  const assignRoute = useEducationMutation(() => educationService.assignTransport(institutionId, Number(assignRouteId), sid, {}), 'Route assigned.');
  const pingGps = useEducationMutation(() => educationService.updateVehicleLocation(institutionId, Number(vehId), { latitude: Number(lat), longitude: Number(lng), recordedAt: new Date().toISOString() }), 'GPS updated.');
  const addVisitor = useEducationMutation(() => educationService.issueVisitor(institutionId, { visitorName, purpose: visitorPurpose, ...(sid ? { studentId: sid } : {}) }), 'Visitor pass created.');
  const checkIn = useEducationMutation(() => educationService.checkInVisitor(institutionId, Number(visitorId)), 'Visitor checked in.');
  const addInv = useEducationMutation(() => educationService.createInventoryItem(institutionId, { branchId: bid, sku: invSku, name: invName, reorderLevel: 5 }), 'Inventory item added.');
  const addCanteen = useEducationMutation(() => educationService.createCanteenItem(institutionId, { name: canteenName, price: Number(canteenPrice) }), 'Canteen item added.');
  const orderCanteen = useEducationMutation(() => educationService.placeCanteenOrder(institutionId, sid, [{ itemId: Number(canteenItemId), quantity: 1 }]), 'Canteen order placed.');
  const regDevice = useMutation({
    mutationFn: () => educationService.registerDevice(institutionId, { branchId: bid, deviceCode, integrationType: 'RFID' }),
    onSuccess: async (r) => { Alert.alert('Device Registered', `Secret: ${r.deviceSecret ?? ''}`); await refresh(); },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
  const bindCred = useEducationMutation(() => educationService.registerDeviceCredential(institutionId, sid, { method: 'RFID', credential: credToken }), 'Credential bound.');
  const setComp = useEducationMutation(() => educationService.setStaffCompensation(institutionId, Number(staffId), { monthlySalary: Number(salary), effectiveFrom: new Date().toISOString().slice(0, 10) }), 'Salary set.');
  const createPayroll = useEducationMutation(() => educationService.createPayrollRun(institutionId, payrollMonth), 'Payroll run created.');
  const approvePayroll = useEducationMutation(() => educationService.payrollAction(institutionId, Number(runId), 'APPROVE'), 'Payroll approved.');
  const payPayroll = useEducationMutation(() => educationService.payrollAction(institutionId, Number(runId), 'PAY', { paymentReference: payoutRef, paymentMethod: 'BANK_TRANSFER' }), 'Payroll paid.');
  const reqLeave = useEducationMutation(() => educationService.createHostelLeave(institutionId, { studentId: sid, leaveType: 'OUTING', reason: leaveReason, startsAt: leaveStart, expectedReturnAt: leaveEnd }), 'Hostel leave requested.');
  const leaveAction = (leaveId: number, action: 'review' | 'checkout' | 'checkin', decision?: string) =>
    educationService.hostelLeaveAction(institutionId, leaveId, action, decision ? { decision } : undefined)
      .then(async () => { Alert.alert('Done', `Leave ${action} completed.`); await refresh(); })
      .catch((e: Error) => Alert.alert('Error', e.message));

  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Library ({(booksQ.data ?? []).length}) & Hostel ({(roomsQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Book title" value={bookTitle} onChangeText={setBookTitle} />
          <Pressable style={s.btn} disabled={!bookTitle} onPress={() => addBook.mutate()}><Text style={s.btnText}>Add</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Loan Book ID" keyboardType="numeric" value={loanBookId} onChangeText={setLoanBookId} />
          <Pressable style={s.btnOutline} disabled={!sid || !loanBookId} onPress={() => loanBook.mutate()}><Text style={s.btnOutlineText}>Loan</Text></Pressable>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Return Loan ID" keyboardType="numeric" value={returnLoanId} onChangeText={setReturnLoanId} />
          <Pressable style={s.btnOutline} disabled={!returnLoanId} onPress={() => returnBook.mutate()}><Text style={s.btnOutlineText}>Return</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Building" value={building} onChangeText={setBuilding} />
          <TextInput style={[s.input, { width: 85 }]} placeholder="Room #" value={roomNumber} onChangeText={setRoomNumber} />
          <Pressable style={s.btnOutline} disabled={!bid || !building || !roomNumber} onPress={() => addRoom.mutate()}><Text style={s.btnOutlineText}>Add room</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Allocate Room ID" keyboardType="numeric" value={allocRoomId} onChangeText={setAllocRoomId} />
          <Pressable style={s.btnOutline} disabled={!sid || !allocRoomId} onPress={() => allocBed.mutate()}><Text style={s.btnOutlineText}>Allocate bed</Text></Pressable>
        </View>
        <Text style={s.muted}>Hostel Out-Pass / Leaves ({(hostelLeavesQ.data ?? []).length})</Text>
        <TextInput style={s.input} placeholder="Leave reason" value={leaveReason} onChangeText={setLeaveReason} />
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Starts (ISO offset)" value={leaveStart} onChangeText={setLeaveStart} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Return (ISO offset)" value={leaveEnd} onChangeText={setLeaveEnd} />
          <Pressable style={s.btnOutline} disabled={!sid || !leaveReason || !leaveStart || !leaveEnd} onPress={() => reqLeave.mutate()}><Text style={s.btnOutlineText}>Request</Text></Pressable>
        </View>
        {(hostelLeavesQ.data ?? []).slice(0, 3).map((l) => (
          <View key={l.id} style={s.itemRow}>
            <Text style={s.itemText}>#{l.id} {val(l, 'given_name')} · {val(l, 'status')}</Text>
            <View style={s.row}>
              {val(l, 'status') === 'PENDING' && <Pressable style={s.btnOutline} onPress={() => leaveAction(Number(l.id), 'review', 'APPROVED')}><Text style={s.btnOutlineText}>Approve</Text></Pressable>}
              {val(l, 'status') === 'APPROVED' && <Pressable style={s.btnOutline} onPress={() => leaveAction(Number(l.id), 'checkout')}><Text style={s.btnOutlineText}>Out</Text></Pressable>}
              {val(l, 'status') === 'CHECKED_OUT' && <Pressable style={s.btnOutline} onPress={() => leaveAction(Number(l.id), 'checkin')}><Text style={s.btnOutlineText}>In</Text></Pressable>}
            </View>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Transport ({(routesQ.data ?? []).length}), Visitors & Inventory</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 80 }]} placeholder="Code" value={routeCode} onChangeText={setRouteCode} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Route name" value={routeName} onChangeText={setRouteName} />
          <Pressable style={s.btn} disabled={!bid || !routeCode || !routeName} onPress={() => addRoute.mutate()}><Text style={s.btnText}>Add</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Route ID for student" keyboardType="numeric" value={assignRouteId} onChangeText={setAssignRouteId} />
          <Pressable style={s.btnOutline} disabled={!sid || !assignRouteId} onPress={() => assignRoute.mutate()}><Text style={s.btnOutlineText}>Assign</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 70 }]} placeholder="Veh ID" keyboardType="numeric" value={vehId} onChangeText={setVehId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Lat" value={lat} onChangeText={setLat} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Lng" value={lng} onChangeText={setLng} />
          <Pressable style={s.btnOutline} disabled={!vehId || !lat} onPress={() => pingGps.mutate()}><Text style={s.btnOutlineText}>GPS</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Visitor name" value={visitorName} onChangeText={setVisitorName} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Purpose" value={visitorPurpose} onChangeText={setVisitorPurpose} />
          <Pressable style={s.btnOutline} disabled={!visitorName || !visitorPurpose} onPress={() => addVisitor.mutate()}><Text style={s.btnOutlineText}>Pass</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Visitor ID check-in" keyboardType="numeric" value={visitorId} onChangeText={setVisitorId} />
          <Pressable style={s.btnOutline} disabled={!visitorId} onPress={() => checkIn.mutate()}><Text style={s.btnOutlineText}>Check in</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 85 }]} placeholder="SKU" value={invSku} onChangeText={setInvSku} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Inventory item" value={invName} onChangeText={setInvName} />
          <Pressable style={s.btnOutline} disabled={!bid || !invSku || !invName} onPress={() => addInv.mutate()}><Text style={s.btnOutlineText}>Add</Text></Pressable>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Canteen ({(canteenQ.data ?? []).length}), Devices & Payroll ({(payrollQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Canteen item" value={canteenName} onChangeText={setCanteenName} />
          <TextInput style={[s.input, { width: 75 }]} placeholder="Price" keyboardType="numeric" value={canteenPrice} onChangeText={setCanteenPrice} />
          <Pressable style={s.btn} disabled={!canteenName || !canteenPrice} onPress={() => addCanteen.mutate()}><Text style={s.btnText}>Add</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Order Item ID" keyboardType="numeric" value={canteenItemId} onChangeText={setCanteenItemId} />
          <Pressable style={s.btnOutline} disabled={!sid || !canteenItemId} onPress={() => orderCanteen.mutate()}><Text style={s.btnOutlineText}>Order</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="RFID device code" value={deviceCode} onChangeText={setDeviceCode} />
          <Pressable style={s.btnOutline} disabled={!bid || !deviceCode} onPress={() => regDevice.mutate()}><Text style={s.btnOutlineText}>Register</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Student RFID token" value={credToken} onChangeText={setCredToken} />
          <Pressable style={s.btnOutline} disabled={!sid || !credToken} onPress={() => bindCred.mutate()}><Text style={s.btnOutlineText}>Bind RFID</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Staff ID" keyboardType="numeric" value={staffId} onChangeText={setStaffId} />
          <TextInput style={[s.input, { width: 90 }]} placeholder="Salary" keyboardType="numeric" value={salary} onChangeText={setSalary} />
          <Pressable style={s.btnOutline} disabled={!staffId || !salary} onPress={() => setComp.mutate()}><Text style={s.btnOutlineText}>Set pay</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Payroll YYYY-MM-DD" value={payrollMonth} onChangeText={setPayrollMonth} />
          <Pressable style={s.btnOutline} disabled={!payrollMonth} onPress={() => createPayroll.mutate()}><Text style={s.btnOutlineText}>Run</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 70 }]} placeholder="Run ID" keyboardType="numeric" value={runId} onChangeText={setRunId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Payout ref" value={payoutRef} onChangeText={setPayoutRef} />
          <Pressable style={s.btnOutline} disabled={!runId} onPress={() => approvePayroll.mutate()}><Text style={s.btnOutlineText}>Approve</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!runId || !payoutRef} onPress={() => payPayroll.mutate()}><Text style={s.btnOutlineText}>Pay</Text></Pressable>
        </View>
        {(payrollQ.data ?? []).slice(0, 2).map((r) => <View key={r.id} style={s.itemRow}><Text style={s.itemText}>{val(r, 'period_month')}</Text><Text style={s.muted}>{val(r, 'status')} · ₹{val(r, 'total_amount')}</Text></View>)}
        {(payrollLinesQ.data ?? []).slice(0, 3).map((ln) => (
          <View key={ln.id} style={s.itemRow}>
            <Text style={s.itemText}>{val(ln, 'full_name', 'email')} · ₹{val(ln, 'net_amount')}</Text>
            <Pressable style={s.btnOutline} onPress={() => Linking.openURL(educationService.payslipPdfUrl(institutionId, Number(runId), Number(ln.id)))}><Text style={s.btnOutlineText}>Payslip PDF</Text></Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}
