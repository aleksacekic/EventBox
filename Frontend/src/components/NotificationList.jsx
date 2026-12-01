import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getNotificationText } from '../notifications';
import { formatDateTime, formatRelativeTime, parseUtcDate } from '../utils/date';

const IKONE = { Reakcija: 'la-star', Komentar: 'la-comment', Prijava: 'la-flag' };

// Lista notifikacija: koriste je strana /notifikacije i okvir na pocetnoj (compact).
// newAfterId: notifikacije sa vecim ID-jem su nove i istaknute su.
function NotificationList({ notifications, newAfterId, compact = false }) {
  const { t } = useTranslation();

  return (
    <ul className={`notif-list ${compact ? 'notif-list--compact' : ''}`}>
      {notifications.map((n) => {
        const nova = n.id > newAfterId;
        return (
          <li key={n.id}>
            <Link to={`/objava/${n.eventId}`} className={`notif-item ${nova ? 'is-new' : ''}`}>
              <span className={`notif-icon ${n.type === 'Prijava' ? 'is-report' : ''}`} aria-hidden="true">
                <i className={`la ${IKONE[n.type] ?? 'la-bell'}`} />
              </span>
              <span className="notif-body">
                <span className="notif-text">{getNotificationText(n)}</span>
                <time
                  className="notif-time"
                  dateTime={parseUtcDate(n.createdAt)?.toISOString()}
                  title={formatDateTime(n.createdAt)}
                >
                  {formatRelativeTime(n.createdAt)}
                </time>
              </span>
              {nova && <span className="notif-dot" role="img" aria-label={t('notifications.new')} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default NotificationList;
