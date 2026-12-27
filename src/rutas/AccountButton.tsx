import { useState } from 'react'
import { useAuth } from '../auth/authContext'
import { hasPendingAvisos } from '../avisos/avisos'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { hasUnsentData } from '../firebase/pendingWrites'
import { UserMenu } from './UserMenu'
import { clearDeviceData } from './deviceData'

/** The user button of the home screen, with its menu and the sign out confirmation. */
export function AccountButton({ name }: { name?: string | null }) {
  const { logOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmLogOut, setConfirmLogOut] = useState<{ unsent: boolean } | null>(null)

  return (
    <>
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label="Menú de usuario"
        aria-haspopup="dialog"
        title="Menú de usuario"
        className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0"
      >
        <Icon name="person" className="text-[24px]" />
      </button>
      {menuOpen && (
        <UserMenu
          name={name}
          onClose={() => setMenuOpen(false)}
          onLogOut={async () => {
            const unsent = (await hasUnsentData()) || hasPendingAvisos()
            // The menu goes first: two dialogs on top of each other would fight for the focus.
            setMenuOpen(false)
            setConfirmLogOut({ unsent })
          }}
        />
      )}
      {confirmLogOut && (
        <ConfirmDialog
          title="¿Cerrar sesión?"
          message={
            confirmLogOut.unsent
              ? 'Hay cambios que aún no se han subido y se perderán. Para conservarlos, espera a tener cobertura con la app abierta.'
              : 'Se borrarán de este móvil el progreso y las rutas sin guardar. Las rutas guardadas no se tocan.'
          }
          confirmLabel={confirmLogOut.unsent ? 'Cerrar sesión y perderlos' : 'Cerrar sesión'}
          onConfirm={() => {
            clearDeviceData()
            void logOut()
          }}
          onCancel={() => setConfirmLogOut(null)}
        />
      )}
    </>
  )
}
