import { projectName, useModel } from '../core/model'
import MenuBar from './MenuBar'
import { useMenus } from './useMenus'


/* =========================
   Title bar
   ========================= */

// The strip at the top of the window. The logo opens the menus, and the file name follows.
// The system buttons sit over the right end.
export default function Titlebar() {
  const model = useModel()
  const menus = useMenus()
  const open = model.file !== null

  return (
    <div className="titlebar">
      <div className="titlebar-left">
        <MenuBar menus={menus}>
          <img src={`${import.meta.env.BASE_URL}icons/aekumi-symbol.svg`} width={22} height={22} alt="" />
        </MenuBar>
        <span>{open ? projectName(model) : 'Aekumi'}</span>
      </div>
    </div>
  )
}
