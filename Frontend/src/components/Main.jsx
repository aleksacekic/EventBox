import { api } from '../api';
import React from 'react'
import EventFeed from './EventFeed'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { formatDate, datePickerLocale, datePickerFormat } from '../utils/date';
import Avatar from './Avatar';
import { useAuth } from '../auth';
import NotificationList from './NotificationList';
import { useNotifications } from '../notifications';

const BROJ_U_OKVIRU = 5; // notifikacije u desnoj koloni


function Main({ onCreateEvent, noviDogadjaj }) {

  const { t } = useTranslation();
  const { userId } = useAuth();
  const { notifications, notificationsStatus, lastSeenId } = useNotifications();
  const [korisnik, setKorisnik] = useState(null);
  const [NazivPicker, setNazivPicker] = useState("");
  const [NazivZaSlanje, setNazivZaSlanje] = useState("default");

  // Koji filter je trenutno aktivan - jedan izvor istine umesto rucnog
  // pokazivanja/sakrivanja div-ova preko document.getElementById.
  const [filterMode, setFilterMode] = useState('sve'); // 'sve' | 'datum' | 'naziv'
  // Menja se samo kad se filter potpuno resetuje - <EventFeed key={feedKey}>
  // se onda ponovo montira iz pocetka i sam ucita opsti feed (cisto, bez
  // dodatne logike ovde za "vracanje" stare liste).
  const [feedKey, setFeedKey] = useState(0);

  // za datum kod radio buttona

  const [datumPicker, setDatumPicker] = useState(() => new Date());
  const [dateZaSlanje, setDateZaSlanje] = useState(() => new Date("2000-01-01"));

  const applyDateFilter = () => {
    const local = (new Date(`${datumPicker.getFullYear()}-${datumPicker.getMonth()+1}-${datumPicker.getDate()}`));
    setDateZaSlanje(local);
  }

  const applyTitleFilter = () => {
    setNazivZaSlanje(NazivPicker);
  }

  const resetFilter = () => {
    setFilterMode('sve');
    setDatumPicker(new Date());
    setDateZaSlanje(new Date("2000-01-01"));
    setNazivPicker("");
    setNazivZaSlanje("default");
    setFeedKey(k => k + 1);
  }

  const handleDateChange = (datum) => {
    setDatumPicker(datum);
  }


  const handleTitleChange = (event) => {
    setNazivPicker(event.target.value);
  }

  useEffect(() => {
    loadUser();
  }, []);

  const korisnik_Id = userId;
  
  const loadUser = async () => {
    try {
      const data = await api.get(`/api/users/${korisnik_Id}`);
      setKorisnik(data);
    } catch (error) {
      console.log(error);
    }
  };

  //-------------------------------------------------------------------------------------------------------
  


  // [SignalR] Konekcija za notifikacije premestena u src/notifications.jsx
  // (NotificationsProvider), montiran jednom u App.jsx - da radi na svakoj
  // strani, ne samo dok je korisnik na /pocetna. Vidi useNotifications() gore.

  return (
    <div>
      <main>
        <div className="main-section">
          <div className="container">
            <div className="main-section-data">
              <div className="row">
                <div className="col-lg-3 col-md-4 pd-left-none no-pd">
                  <div className="main-left-sidebar no-margin">
                    <div className="user-data full-width ">
                      <div className="user-profile d-none d-sm-block"> {/* OVIM SAM SAKRIO USER-PROFILE ZA MOBILNE TELEFONE */}
                        <div className="username-dt">
                          {korisnik ? (
                          <div className="usr-pic">
                            <Avatar className="profilnaslikahomepage" slika={korisnik.profileImage} ime={korisnik.firstName} />
                          </div>) : (
                              <p>{t('header.userUnavailable')}</p>
                            )}
                        </div>
                        {korisnik ? (
                        <div className="user-specs">
                          <h3>{korisnik.firstName} {korisnik.lastName}</h3>
                          <span>@{korisnik.username}</span>
                        </div>
                     ) : (
                      <p>{t('header.userUnavailable')}</p>
                    )}
                      </div>{/*user-profile end*/}
                      <ul className="user-fw-status">
                        <li>
                          <Link to="/profil">{t('home.viewProfile')}</Link>
                        </li>
                      </ul>
                    </div>{/*user-data end*/}

                  </div> {/*main-left-sidebar end*/}
                </div>
                <div className="col-lg-6 col-md-8 no-pd">
                  <div className="main-ws-sec">
                    <div className="post-topbar">
                      <div className="user-picy">
                      {korisnik ? (
                          <div className="usr-pic">
                            <Avatar className="profilnaslikahomepageobjava" slika={korisnik.profileImage} ime={korisnik.firstName} />
                          </div>) : (
                              <p>{t('header.userUnavailable')}</p>
                            )}
                      </div>
                      <div className="post-st">
                        <ul>
                          {/* <li><a class="post_project" href="#" title="">Post a Project</a></li> */}
                          <li><a className="post-jb active" href="#" onClick={(e) => { e.preventDefault(); onCreateEvent?.(); }}>{t('home.createEvent')}</a></li>
                        </ul>
                      </div>{/*post-st end*/}
                    </div>{/*post-topbar end*/}

                    <div className="feed-filter">
                      <div className="feed-filter-tabs">
                        <button
                          type="button"
                          className={filterMode === 'sve' ? 'active' : ''}
                          onClick={resetFilter}
                        >
                          {t('home.filterAll')}
                        </button>
                        <button
                          type="button"
                          className={filterMode === 'datum' ? 'active' : ''}
                          onClick={() => setFilterMode('datum')}
                        >
                          {t('home.filterDate')}
                        </button>
                        <button
                          type="button"
                          className={filterMode === 'naziv' ? 'active' : ''}
                          onClick={() => setFilterMode('naziv')}
                        >
                          {t('home.filterTitle')}
                        </button>
                      </div>

                      {filterMode === 'datum' && (
                        <div className="feed-filter-controls">
                          <DatePicker
                            locale={datePickerLocale()}
                            minDate={new Date()}
                            selected={datumPicker}
                            onChange={(datum) => handleDateChange(datum)}
                            placeholderText={t('home.pickDate')}
                            dateFormat={datePickerFormat()}
                            calendarClassName="eb-calendar"
                            className="feed-filter-input"
                          />
                          <button className="feed-filter-search-btn" onClick={applyDateFilter}>{t('home.search')}</button>
                        </div>
                      )}

                      {filterMode === 'naziv' && (
                        <div className="feed-filter-controls">
                          <input
                            type="text"
                            className="feed-filter-input"
                            placeholder={t('home.titlePlaceholder')}
                            value={NazivPicker}
                            onChange={(event) => handleTitleChange(event)}
                          />
                          <button className="feed-filter-search-btn" onClick={applyTitleFilter}>{t('home.search')}</button>
                        </div>
                      )}

                      {(dateZaSlanje.getTime() !== new Date("2000-01-01").getTime() || NazivZaSlanje !== "default") && (
                        <div className="feed-filter-active-note">
                          <span>
                            {NazivZaSlanje !== "default"
                              ? t('home.showingByTitle', { title: NazivZaSlanje })
                              : t('home.showingByDate', { date: formatDate(datumPicker) })}
                          </span>
                          <button className="feed-filter-reset" onClick={resetFilter}>{t('home.showAll')}</button>
                        </div>
                      )}
                    </div>{/*feed-filter end*/}

                    <div className="posts-section" >
                      <EventFeed key={feedKey} primljenDatum={dateZaSlanje} primljenNaziv={NazivZaSlanje} noviDogadjaj={noviDogadjaj} />


                    </div>{/*posts-section end*/}
                  </div>{/*main-ws-sec end*/}
                </div>
                <div className="col-lg-3 pd-right-none no-pd">
                  {/* Uzi ekrani (ispod 992px) nemaju desnu kolonu: notifikacije su tamo samo na
                      strani /notifikacije, koja je na svakom ekranu dostupna iz navigacije */}
                  <div className="right-sidebar">
                    <section className="notif-card notif-widget" aria-labelledby="notif-widget-naslov">
                      <div className="notif-widget-header">
                        <h2 id="notif-widget-naslov">{t('nav.notifications')}</h2>
                        <Link to="/notifikacije">{t('notifications.seeAll')}</Link>
                      </div>
                      {notifications.length > 0 ? (
                        <NotificationList
                          notifications={notifications.slice(0, BROJ_U_OKVIRU)}
                          newAfterId={lastSeenId}
                          compact
                        />
                      ) : notificationsStatus === 'ready' && (
                        <p className="notif-widget-empty">{t('home.noNotifications')}</p>
                      )}
                    </section>
                  </div>{/*right-sidebar end*/}
                </div>
              </div>
            </div>{/* main-section-data end*/}
          </div>
        </div>
      </main>

    </div>
  )
}

export default Main