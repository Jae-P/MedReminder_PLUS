import { set, get } from 'idb-keyval'
import { Medication, User, Adherence } from './types'
const USER_KEY='mr_user', MEDS_KEY='mr_meds', LOG_KEY='mr_log'
export async function saveUser(user:User){ await set(USER_KEY,user) }
export async function loadUser():Promise<User|null>{ return (await get(USER_KEY)) ?? null }
export async function saveMeds(meds:Medication[]){ await set(MEDS_KEY,meds) }
export async function loadMeds():Promise<Medication[]>{ return (await get(MEDS_KEY)) ?? [] }
export async function saveLog(log:Adherence[]){ await set(LOG_KEY,log) }
export async function loadLog():Promise<Adherence[]>{ return (await get(LOG_KEY)) ?? [] }