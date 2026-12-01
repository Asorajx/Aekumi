import { SettingsIcon } from '../components/icons'
import { projectName, useModel } from '../core/model'
import { toggleSettings, useSettingsOpen } from '../core/settingsPage'
import MenuBar from './MenuBar'
import { useMenus } from './useMenus'


/* =========================
   Title bar
   ========================= */

// The strip at the top of the window. The logo opens the menus, and the file name follows. The Settings button is at the right end, next to
// the system buttons that sit over it.
export default function Titlebar() {
  const model = useModel()
  const menus = useMenus()
  const open = model.file !== null
  const settings = useSettingsOpen()

  return (
    <div className="titlebar">
      <div className="titlebar-left">
        <MenuBar menus={menus}>
          <img src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={22} height={22} alt="" />
        </MenuBar>
        <span>{open ? projectName(model) : 'Aekumi'}</span>
      </div>
      <button className="icon-button titlebar-settings" aria-label="Settings" title="Settings" aria-pressed={settings} onClick={toggleSettings}>
        <SettingsIcon />
      </button>
    </div>
  )
}
