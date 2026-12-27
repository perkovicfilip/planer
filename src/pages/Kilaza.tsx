import { Weight } from './Ishrana'
import { PageHeader } from '../ui/kit'

export default function Kilaza() {
  return (
    <div className="md:flex md:flex-col md:flex-1 md:min-h-0">
      <PageHeader title="Kilaža" right={<a href="#/pregled" className="text-sm text-accent">← Ciljevi i navike</a>} />
      <Weight />
    </div>
  )
}
