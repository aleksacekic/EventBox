import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Header from '../components/Header'
import Footer from '../components/Footer'
import NotificationList from '../components/NotificationList'
import { useNotifications } from '../notifications'

// Sve notifikacije (poslednjih 50). Otvaranje strane ih oznacava kao vidjene, pa znacka
// u navigaciji nestaje; one koje su bile nove ostaju istaknute dok se strana ne napusti.
function NotificationsPage() {
  const { t } = useTranslation()
  const { notifications, notificationsStatus, loadNotifications, lastSeenId, markNotificationsSeen } = useNotifications()
  const [newAfterId] = useState(lastSeenId)

  useEffect(() => {
    markNotificationsSeen()
  }, [markNotificationsSeen])

  return (
    <div className="wrapper">
      <Header />
      <main className="notif-main">
        <div className="container">
          <section className="notif-card" aria-labelledby="notif-naslov">
            <h1 id="notif-naslov">{t('nav.notifications')}</h1>

            {notifications.length > 0 ? (
              <NotificationList notifications={notifications} newAfterId={newAfterId} />
            ) : notificationsStatus === 'loading' ? (
              <div className="lista-loader" role="status">
                <span className="lista-loader-sadrzaj">
                  <span className="lista-loader-spinner" />
                  {t('common.loading')}
                </span>
              </div>
            ) : notificationsStatus === 'error' ? (
              <div className="lista-greska">
                {t('common.loadFailed')}{' '}
                <button type="button" onClick={loadNotifications}>{t('common.retry')}</button>
              </div>
            ) : (
              <div className="notif-empty">
                <i className="la la-bell-o" aria-hidden="true" />
                <p>{t('home.noNotifications')}</p>
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default NotificationsPage
