import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: MigrationGate })

function MigrationGate() {
  return <main><h1>PORT Intelligence</h1><p>Private console unavailable while production authentication and data connections are being configured.</p></main>
}
