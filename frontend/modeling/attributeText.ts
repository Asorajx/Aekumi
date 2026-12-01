import type { Attribute, Operation } from '../../shared/schema'
import { formatAttribute, formatOperation, parseAttribute, parseOperation } from '../../shared/memberText'
import type { ListName } from '../core/model'

export { formatAttribute, formatOperation, parseAttribute, parseOperation }


/* =========================
   Member text
   ========================= */

// The same two steps for either list, so a row does not need to know which kind it is.
export const formatMember = (list: ListName, member: Attribute | Operation) =>
  list === 'attributes' ? formatAttribute(member as Attribute) : formatOperation(member as Operation)

export const parseMember = (list: ListName, text: string, previous: { name: string; type?: string }) =>
  list === 'attributes' ? parseAttribute(text, { name: previous.name, type: previous.type ?? '' }) : parseOperation(text, previous)
