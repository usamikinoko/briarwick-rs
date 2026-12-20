import { Switch } from '$lib/components/ui/switch'

export default function SettingsSwitch(props: {
  checked: boolean
  label: string
  onchange: (next: boolean) => void
}) {
  return <Switch checked={props.checked} label={props.label} onchange={props.onchange} />
}
