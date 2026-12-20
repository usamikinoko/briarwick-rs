import { Power, PowerOff } from 'lucide-solid'
import type { PowerModuleId } from '@ipc/contract'
import { Button } from '$lib/components/ui/button'
import { modules, toggleModulePower } from '$lib/stores/modules.svelte'

export function ModulePowerButton(props: { id: PowerModuleId; label: string }) {
  const running = () => modules.running(props.id)
  const busy = () => {
    const signal = modules.signal(props.id)
    return signal === 'starting' || signal === 'closing'
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      tooltip={`${running() ? '关闭' : '开启'}${props.label}`}
      disabled={busy()}
      onClick={() => void toggleModulePower(props.id)}
    >
      {running() ? (
        <PowerOff class="size-[15px]" strokeWidth={1.9} />
      ) : (
        <Power class="size-[15px]" strokeWidth={1.9} />
      )}
    </Button>
  )
}
