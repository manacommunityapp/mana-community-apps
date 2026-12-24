import { Redirect } from 'expo-router';

/** Society rules are fixed, real jobs on the server; there is no free-form rule builder. */
export default function AutomationBuilderRedirect() {
  return <Redirect href="/automation" />;
}
