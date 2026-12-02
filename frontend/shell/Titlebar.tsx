import { SettingsIcon } from '../components/icons'
import { projectName, useModel } from '../core/model'
import { toggleSettings, useSettingsOpen } from '../core/settingsPage'
import MenuBar from './MenuBar'
import { useMenus } from './useMenus'
import { mod } from '../core/shortcuts'


/* =========================
   Title bar
   ========================= */

// The strip at the top of the window. The logo opens the menus, and the file name follows. The Model and Board switch is in the middle, and the Settings button
// is at the right end, next to the system buttons that sit over it.
type Props = { view: 'model' | 'board'; onView: (view: 'model' | 'board') => void }

export default function Titlebar({ view, onView }: Props) {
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
      {open ? (
        <div className="tabs titlebar-views">
          <button aria-pressed={view === 'model'} onClick={() => onView('model')}>Model</button>
          <button aria-pressed={view === 'board'} onClick={() => onView('board')}>Board</button>
        </div>
      ) : <span />}
      <button className="icon-button titlebar-settings" aria-label="Settings" data-shortcut={`${mod},`} aria-pressed={settings} onClick={toggleSettings}>
        <SettingsIcon />
      </button>
    </div>
  )
}
