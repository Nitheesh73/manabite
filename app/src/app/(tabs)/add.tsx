import { Redirect } from 'expo-router';
// The Add tab is a button that opens the add flow; this route is never focused directly.
export default function AddTab() {
  return <Redirect href="/add/restaurant" />;
}
