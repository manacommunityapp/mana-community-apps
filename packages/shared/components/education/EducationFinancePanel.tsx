import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  years: EducationRecord[];
  students: EducationRecord[];
}

export function EducationFinancePanel({ institutionId, years, students }: Props) {
  const qc = useQueryClient();
  const stu = Number(students[0]?.id ?? 0);
  const [structName, setStructName] = useState('');
  const [structId, setStructId] = useState('');
  const [lineAmount, setLineAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [awardDesc, setAwardDesc] = useState('');
  const [awardAmt, setAwardAmt] = useState('');
  const [payInvId, setPayInvId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'UPI' | 'GATEWAY'>('UPI');
  const [gatewayProvider, setGatewayProvider] = useState<'CASHFREE' | 'RAZORPAY'>('CASHFREE');
  const [payRef, setPayRef] = useState('');
  const [verifyId, setVerifyId] = useState('');
  const [gatewayPayId, setGatewayPayId] = useState('');
  const [gatewaySig, setGatewaySig] = useState('');
  const [refundInvId, setRefundInvId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [reviewRefId, setReviewRefId] = useState('');
  const [reviewPayRef, setReviewPayRef] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expRef, setExpRef] = useState('');
  const [progName, setProgName] = useState('');
  const [progProv, setProgProv] = useState('');
  const [progAmt, setProgAmt] = useState('');
  const [progDeadline, setProgDeadline] = useState('');
  const [reviewAppId, setReviewAppId] = useState('');

  const ledgerQ = useQuery({ queryKey: ['education', institutionId, 'ledger'], queryFn: () => educationService.ledgerEntries(institutionId), enabled: institutionId > 0, retry: false });
  const structsQ = useQuery({ queryKey: ['education', institutionId, 'fee-structs'], queryFn: () => educationService.feeStructures(institutionId), enabled: institutionId > 0, retry: false });
  const awardsQ = useQuery({ queryKey: ['education', institutionId, 'fee-awards'], queryFn: () => educationService.feeAwards(institutionId), enabled: institutionId > 0, retry: false });
  const progsQ = useQuery({ queryKey: ['education', 'schol-progs'], queryFn: educationService.networkScholarshipPrograms, enabled: institutionId > 0, retry: false });
  const checkoutOptsQ = useQuery({ queryKey: ['education', institutionId, 'checkout-options'], queryFn: () => educationService.checkoutOptions(institutionId), enabled: institutionId > 0, retry: false });

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const createStruct = useMutation({
    mutationFn: () => educationService.createFeeStructure(institutionId, { academicYearId: Number(years[0]?.id), name: structName }),
    onSuccess: async (r) => { setStructId(String(r.id ?? '')); Alert.alert('Created', `Structure #${r.id}`); await refresh(); },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
  const addLine = useEducationMutation(() => educationService.addFeeLine(institutionId, Number(structId), { feeCode: 'TUITION', description: 'Tuition', amount: Number(lineAmount) }), 'Fee line added.');
  const setPlan = useEducationMutation(() => educationService.setInstallments(institutionId, Number(structId), [{ name: 'Annual', dueDate, percentage: 100 }]), 'Installments saved.');
  const activate = useEducationMutation(() => educationService.activateFeeStructure(institutionId, Number(structId)), 'Fee structure activated.');
  const reqAward = useEducationMutation(() => educationService.requestFeeAward(institutionId, stu, { academicYearId: Number(years[0]?.id), awardType: 'SCHOLARSHIP', description: awardDesc, amount: Number(awardAmt) }), 'Fee award requested.');
  const issueInv = useEducationMutation(() => educationService.issueInvoice(institutionId, stu, { structureId: Number(structId) }), 'Invoice issued.');
  const recordPay = useMutation({
    mutationFn: () => educationService.recordFeePayment(institutionId, Number(payInvId), {
      amount: Number(payAmount),
      method: payMethod,
      ...(payMethod === 'GATEWAY' ? { gatewayProvider } : { reference: payRef }),
    }),
    onSuccess: async (res) => {
      setVerifyId(String(res.id ?? ''));
      Alert.alert(
        payMethod === 'GATEWAY' ? `${gatewayProvider} Order Created` : 'Done',
        payMethod === 'GATEWAY'
          ? `Payment #${res.id} · Ref ${val(res, 'reference')}${res.paymentSessionId ? `\nSession: ${String(res.paymentSessionId)}` : ''}`
          : 'Payment recorded.',
      );
      await refresh();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
  const verifyPay = useEducationMutation(() => educationService.verifyFeePayment(institutionId, Number(verifyId), { decision: 'VERIFY', ...(gatewayPayId ? { gatewayPaymentId: gatewayPayId, gatewaySignature: gatewaySig } : {}) }), 'Payment verified.');
  const reqRefund = useEducationMutation(() => educationService.requestRefund(institutionId, Number(refundInvId), { amount: Number(refundAmount), reason: refundReason }), 'Refund requested.');
  const approvePayRefund = useEducationMutation(() => educationService.reviewRefund(institutionId, Number(reviewRefId), { decision: 'APPROVE' }), 'Refund approved.');
  const payRefund = useEducationMutation(() => educationService.reviewRefund(institutionId, Number(reviewRefId), { decision: 'PAY', paymentReference: reviewPayRef }), 'Refund paid.');
  const addExp = useEducationMutation(() => educationService.recordExpense(institutionId, { category: 'OPERATIONS', description: expDesc, amount: Number(expAmount), reference: expRef }), 'Expense recorded.');
  const createProg = useEducationMutation(() => educationService.createScholarshipProgram(institutionId, { academicYearId: Number(years[0]?.id), name: progName, providerName: progProv, scope: 'NETWORK', awardType: 'SCHOLARSHIP', amount: Number(progAmt), applicationDeadline: progDeadline }), 'Scholarship program published.');
  const applyProg = useEducationMutation(() => educationService.applyScholarship(Number(progsQ.data?.[0]?.id), stu, 'Merit application'), 'Scholarship applied.');
  const awardApp = useEducationMutation(() => educationService.reviewScholarshipApplication(institutionId, Number(reviewAppId), { status: 'AWARDED' }), 'Scholarship awarded & fee credit applied.');

  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Fee structures, Awards ({(awardsQ.data ?? []).length}) & Invoices</Text>
        <View style={s.row}>
          {(structsQ.data ?? []).map((st) => (
            <Pressable key={st.id} onPress={() => setStructId(String(st.id))} style={[s.chip, structId === String(st.id) && s.chipActive]}>
              <Text style={[s.chipText, structId === String(st.id) && s.chipTextActive]}>#{st.id} {val(st, 'name')}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Fee structure name" value={structName} onChangeText={setStructName} />
          <Pressable style={s.btn} disabled={!structName} onPress={() => createStruct.mutate()}><Text style={s.btnText}>Create</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 85 }]} placeholder="Struct ID" keyboardType="numeric" value={structId} onChangeText={setStructId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Tuition amount" keyboardType="numeric" value={lineAmount} onChangeText={setLineAmount} />
          <Pressable style={s.btnOutline} disabled={!structId || !lineAmount} onPress={() => addLine.mutate()}><Text style={s.btnOutlineText}>Add line</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Due YYYY-MM-DD" value={dueDate} onChangeText={setDueDate} />
          <Pressable style={s.btnOutline} disabled={!structId || !dueDate} onPress={() => setPlan.mutate()}><Text style={s.btnOutlineText}>100% plan</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!structId} onPress={() => activate.mutate()}><Text style={s.btnOutlineText}>Activate</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Fee award desc" value={awardDesc} onChangeText={setAwardDesc} />
          <TextInput style={[s.input, { width: 80 }]} placeholder="Amt" keyboardType="numeric" value={awardAmt} onChangeText={setAwardAmt} />
          <Pressable style={s.btnOutline} disabled={!stu || !awardDesc || !awardAmt} onPress={() => reqAward.mutate()}><Text style={s.btnOutlineText}>+ Award</Text></Pressable>
        </View>
        <Pressable style={s.btn} disabled={!stu || !structId} onPress={() => issueInv.mutate()}><Text style={s.btnText}>Issue invoice for student</Text></Pressable>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Payments ({val(checkoutOptsQ.data, 'primaryGateway')} primary), Refunds &amp; Expenses</Text>
        <View style={s.row}>
          {(['UPI', 'GATEWAY'] as const).map((m) => (
            <Pressable key={m} onPress={() => setPayMethod(m)} style={[s.chip, payMethod === m && s.chipActive]}>
              <Text style={[s.chipText, payMethod === m && s.chipTextActive]}>{m}</Text>
            </Pressable>
          ))}
          {payMethod === 'GATEWAY' && (['CASHFREE', 'RAZORPAY'] as const).map((g) => (
            <Pressable key={g} onPress={() => setGatewayProvider(g)} style={[s.chip, gatewayProvider === g && s.chipActive]}>
              <Text style={[s.chipText, gatewayProvider === g && s.chipTextActive]}>{g}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 75 }]} placeholder="Inv ID" keyboardType="numeric" value={payInvId} onChangeText={setPayInvId} />
          <TextInput style={[s.input, { width: 80 }]} placeholder="Amount" keyboardType="numeric" value={payAmount} onChangeText={setPayAmount} />
          {payMethod === 'UPI' && <TextInput style={[s.input, { flex: 1 }]} placeholder="UPI Ref" value={payRef} onChangeText={setPayRef} />}
        </View>
        <View style={s.row}>
          <Pressable style={s.btn} disabled={!payInvId || !payAmount || (payMethod === 'UPI' && !payRef)} onPress={() => recordPay.mutate()}><Text style={s.btnText}>{payMethod === 'GATEWAY' ? `Pay ${gatewayProvider}` : 'Record UPI'}</Text></Pressable>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Payment ID" keyboardType="numeric" value={verifyId} onChangeText={setVerifyId} />
          <Pressable style={s.btnOutline} disabled={!verifyId} onPress={() => verifyPay.mutate()}><Text style={s.btnOutlineText}>Verify</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Gateway Pay ID" value={gatewayPayId} onChangeText={setGatewayPayId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Gateway Sig" value={gatewaySig} onChangeText={setGatewaySig} />
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 75 }]} placeholder="Inv ID" keyboardType="numeric" value={refundInvId} onChangeText={setRefundInvId} />
          <TextInput style={[s.input, { width: 80 }]} placeholder="Amount" keyboardType="numeric" value={refundAmount} onChangeText={setRefundAmount} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Reason" value={refundReason} onChangeText={setRefundReason} />
        </View>
        <Pressable style={s.btnOutline} disabled={!refundInvId || !refundAmount || !refundReason} onPress={() => reqRefund.mutate()}><Text style={s.btnOutlineText}>Request refund</Text></Pressable>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 80 }]} placeholder="Ref ID" keyboardType="numeric" value={reviewRefId} onChangeText={setReviewRefId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Payout ref" value={reviewPayRef} onChangeText={setReviewPayRef} />
          <Pressable style={s.btnOutline} disabled={!reviewRefId} onPress={() => approvePayRefund.mutate()}><Text style={s.btnOutlineText}>Approve</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!reviewRefId || !reviewPayRef} onPress={() => payRefund.mutate()}><Text style={s.btnOutlineText}>Pay</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Expense" value={expDesc} onChangeText={setExpDesc} />
          <TextInput style={[s.input, { width: 75 }]} placeholder="Amt" keyboardType="numeric" value={expAmount} onChangeText={setExpAmount} />
          <TextInput style={[s.input, { width: 75 }]} placeholder="Ref" value={expRef} onChangeText={setExpRef} />
        </View>
        <Pressable style={s.btnOutline} disabled={!expDesc || !expAmount || !expRef} onPress={() => addExp.mutate()}><Text style={s.btnOutlineText}>Record expense</Text></Pressable>
        <Text style={s.muted}>Institution ledger entries: {(ledgerQ.data ?? []).length}</Text>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Scholarship Programs ({(progsQ.data ?? []).length})</Text>
        <TextInput style={s.input} placeholder="Program name" value={progName} onChangeText={setProgName} />
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Provider" value={progProv} onChangeText={setProgProv} />
          <TextInput style={[s.input, { width: 80 }]} placeholder="Amount" keyboardType="numeric" value={progAmt} onChangeText={setProgAmt} />
          <TextInput style={[s.input, { width: 110 }]} placeholder="YYYY-MM-DD" value={progDeadline} onChangeText={setProgDeadline} />
        </View>
        <View style={s.row}>
          <Pressable style={s.btn} disabled={!progName || !progProv || !progAmt || !progDeadline} onPress={() => createProg.mutate()}><Text style={s.btnText}>Publish program</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!progsQ.data?.length || !stu} onPress={() => applyProg.mutate()}><Text style={s.btnOutlineText}>Apply latest</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Application ID" keyboardType="numeric" value={reviewAppId} onChangeText={setReviewAppId} />
          <Pressable style={s.btnOutline} disabled={!reviewAppId} onPress={() => awardApp.mutate()}><Text style={s.btnOutlineText}>Award</Text></Pressable>
        </View>
      </View>
    </View>
  );
}
