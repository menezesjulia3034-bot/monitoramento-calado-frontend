import { api } from './api.js'
import { demo } from './demo.js'

export const services = import.meta.env.VITE_DATA_MODE === 'demo' ? demo : api
