// ============================================================================
//  Uzivo veza sa serverom - jedna SignalR konekcija dok je korisnik ulogovan
// ----------------------------------------------------------------------------
//  Montirana jednom u App.jsx (iznad <Router>), pa radi na svakoj strani.
//
//  Server (Backend/Models/NotificationService.cs) PRVO upise notifikaciju/poruku u bazu,
//  PA je posalje ovde. Klijent nista ne upisuje sam - ako korisnik nije online,
//  sve ga ceka u bazi i ucita se pri sledecem ulasku.
//
//  Konekcija se prijavljuje istim tokenom kao API (accessTokenFactory), pa server
//  zna ko je korisnik iz tokena, a ne iz ID-a koji bi klijent mogao da izmisli.
//
//  Daje:
//    notifications            - poslednjih 50 notifikacija (NotificationDto sa servera)
//    notificationsStatus      - 'loading' | 'ready' | 'error'
//    unseenCount              - broj notifikacija koje korisnik jos nije video, za znacku u headeru
//    lastSeenId               - ID poslednje vidjene notifikacije
//    markNotificationsSeen()  - oznaci sve ucitane kao vidjene (strana /notifikacije)
//    loadNotifications()      - ponovo ucitaj sa servera (npr. posle brisanja dogadjaja)
//    unreadCount              - broj neprocitanih poruka, za znacku u headeru
//    setUnreadCount(n)        - npr. posle oznacavanja razgovora kao procitanog (server vraca novi broj)
//    subscribeToMessages(fn)  - fn(poruka) za svaku novu poruku; vraca funkciju za odjavu
// ============================================================================
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import { api, API_BASE } from './api'
import { useAuth } from './auth'
import i18n from './i18n'

const NotificationsContext = createContext(null)
const MAX_NOTIFIKACIJA = 50

// Poslednja vidjena notifikacija se pamti u browseru (po korisniku), ne na serveru.
// ID-jevi rastu, pa je sve sa vecim ID-jem novo.
const seenKey = (userId) => `eventbox-notifications-seen-${userId}`

function readLastSeenId(userId) {
  if (!userId) return 0
  try {
    return Number(localStorage.getItem(seenKey(userId))) || 0
  } catch {
    return 0 // localStorage nije dostupan
  }
}

export function NotificationsProvider({ children }) {
  const { userId, token } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [notificationsStatus, setNotificationsStatus] = useState('loading')
  const [seen, setSeen] = useState(() => ({ userId, id: readLastSeenId(userId) }))
  const [unreadCount, setUnreadCount] = useState(0)
  const pretplatniciRef = useRef(new Set())

  // Drugi korisnik u istom browseru ima svoju poslednju vidjenu notifikaciju
  if (seen.userId !== userId) setSeen({ userId, id: readLastSeenId(userId) })
  const lastSeenId = seen.userId === userId ? seen.id : 0
  const newestId = notifications.reduce((max, n) => Math.max(max, n.id), 0)
  const unseenCount = notifications.filter((n) => n.id > lastSeenId).length

  const markNotificationsSeen = useCallback(() => {
    if (!userId || newestId <= lastSeenId) return
    setSeen({ userId, id: newestId })
    try {
      localStorage.setItem(seenKey(userId), String(newestId))
    } catch {
      // bez localStorage-a vazi samo do osvezavanja stranice
    }
  }, [userId, newestId, lastSeenId])

  // Pregledano u drugom tabu -> znacka nestaje i ovde
  useEffect(() => {
    const onStorage = (e) => {
      if (userId && e.key === seenKey(userId)) setSeen({ userId, id: readLastSeenId(userId) })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [userId])

  const loadNotifications = useCallback(async () => {
    if (!userId) return
    try {
      setNotifications(await api.get(`/api/notifications?limit=${MAX_NOTIFIKACIJA}`))
      setNotificationsStatus('ready')
    } catch (error) {
      setNotificationsStatus('error')
      console.error('Greska pri ucitavanju notifikacija:', error)
    }
  }, [userId])

  const loadUnreadCount = useCallback(async () => {
    if (!userId) return
    try {
      setUnreadCount(await api.get('/api/messages/unread-count'))
    } catch (error) {
      console.error('Greska pri ucitavanju broja neprocitanih poruka:', error)
    }
  }, [userId])

  const subscribeToMessages = useCallback((fn) => {
    pretplatniciRef.current.add(fn)
    return () => pretplatniciRef.current.delete(fn)
  }, [])

  useEffect(() => {
    if (!userId || !token) {
      setNotifications([])
      setNotificationsStatus('loading')
      setUnreadCount(0)
      return
    }

    loadNotifications()
    loadUnreadCount()

    const conn = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/notifications`, { accessTokenFactory: () => token })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build()

    conn.on('NotificationCreated', (n) => {
      setNotifications((prev) => [n, ...prev.filter((x) => x.id !== n.id)].slice(0, MAX_NOTIFIKACIJA))
    })

    // Autor je izmenio komentar - notifikacija ostaje na istom mestu sa novim tekstom
    conn.on('NotificationUpdated', (n) => {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? n : x)))
    })

    // Autor je obrisao komentar ili povukao reakciju - notifikacija nestaje, a lista se
    // ponovo ucita da bi se popunila
    conn.on('NotificationDeleted', (id) => {
      setNotifications((prev) => prev.filter((x) => x.id !== id))
      loadNotifications()
    })

    conn.on('MessageReceived', (poruka) => {
      setUnreadCount((b) => b + 1)
      pretplatniciRef.current.forEach((fn) => fn(poruka))
    })

    // Posle prekida veze moglo je nesto da stigne dok nismo bili povezani
    conn.onreconnected(() => {
      loadNotifications()
      loadUnreadCount()
    })

    let ugasena = false
    conn.start().catch((err) => {
      // StrictMode (dev) montira efekat dvaput: prvi connect se gasi usred
      // pregovaranja i baca AbortError - to je ocekivano, ne greska
      if (!ugasena) console.error('SignalR konekcija nije uspela:', err)
    })

    return () => {
      ugasena = true
      conn.stop()
    }
  }, [userId, token, loadNotifications, loadUnreadCount])

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        notificationsStatus,
        loadNotifications,
        unseenCount,
        lastSeenId,
        markNotificationsSeen,
        unreadCount,
        setUnreadCount,
        subscribeToMessages,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('useNotifications mora biti unutar <NotificationsProvider>')
  }
  return ctx
}

// Server cuva vreme u UTC (vidi utils/date.js)
export { parseUtcDate, formatDateTime } from './utils/date'

const TIPOVI_REAKCIJA = ['Zainteresovan', 'Mozda', 'Nezainteresovan']

// Tekst notifikacije za prikaz, na izabranom jeziku (n.type i n.content su vrednosti iz baze)
export function getNotificationText(n) {
  const who = n.actorUsername || i18n.t('notifications.someone')
  const title = n.eventTitle
  if (n.type === 'Reakcija') {
    const tip = TIPOVI_REAKCIJA.includes(n.content) ? n.content : 'other'
    return i18n.t(`notifications.reactions.${tip}`, { who, title })
  }
  if (n.type === 'Komentar') return i18n.t('notifications.comment', { who, title, text: n.content })
  if (n.type === 'Prijava') {
    if (!n.content) return i18n.t('notifications.report', { title })
    const reason = i18n.t(`reportReasons.${n.content}`, { defaultValue: n.content.replace(/_/g, ' ') })
    return i18n.t('notifications.reportWithReason', { title, reason })
  }
  return i18n.t('notifications.other', { title })
}
