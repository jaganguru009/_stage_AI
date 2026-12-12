import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { StageAvatar } from '../stage/StageAvatar'
import { StageButton } from '../stage/StageButton'
import { StageIcon } from '../stage/StageIcon'
import { PageTitle, Empty, useWorkspace, ErrorNotice, RatingBadge } from './shared'
import { api, readImage, readImages, readVideo, initials, dateLabel } from '../../lib/api'

function emptyWork() { return { id: crypto.randomUUID(), title: '', company: '', role: '', year: '', description: '', media: [] } }
const metaLine = item => [item.company, item.role, item.year].filter(Boolean).join(' · ')

function PortfolioMedia({ media, title }) {
  const [active, setActive] = useState(0)
  if (!media || !media.length) return <div className="portfolio-media portfolio-media-empty"><StageIcon name="feed" size={22}/><span>No photos added yet</span></div>
  const current = media[Math.min(active, media.length - 1)]
  return <div className="portfolio-media">
    <div className="portfolio-media-main">{current.type === 'video' ? <video src={current.src} controls preload="metadata"/> : <img src={current.src} alt={title}/>}</div>
    {media.length > 1 && <div className="portfolio-media-thumbs">{media.map((item, index) => <button type="button" key={item.id} className={index === active ? 'active' : ''} onClick={() => setActive(index)} aria-label={`Photo ${index + 1} of ${media.length}`}>{item.type === 'video' ? <span className="thumb-video">▶</span> : <img src={item.src} alt=""/>}</button>)}</div>}
  </div>
}

function PortfolioForm({ work, setWork, onSubmit, onClose, onAddImages, onAddVideo, onRemoveMedia, videoUrl, setVideoUrl, onAddVideoLink, busy, reading, error }) {
  const fields = [['title', 'Title', true], ['company', 'Company or group (optional)', false], ['role', 'Your role (optional)', false], ['year', 'Year (optional)', false]]
  return <div className="production-backdrop" onClick={onClose}><form className="production-form" onClick={event => event.stopPropagation()} onSubmit={onSubmit} role="dialog" aria-modal="true" aria-label="Portfolio item"><header><div><p>PORTFOLIO ITEM</p><h2>Add a piece to your portfolio.</h2></div><button type="button" onClick={onClose}>Close</button></header><ErrorNotice error={error}/><div className="production-fields">{fields.map(([key, label, required]) => <label key={key} className={key === 'title' ? 'full' : ''}>{label}<input required={required} maxLength={key === 'year' ? 20 : 150} value={work[key]} onChange={event => setWork(current => ({ ...current, [key]: event.target.value }))}/></label>)}<label className="full">Description (optional)<textarea maxLength={2000} placeholder="What is this, and why does it matter to you?" value={work.description} onChange={event => setWork(current => ({ ...current, description: event.target.value }))}/></label>
    <div className="full production-media portfolio-media-manager"><span>Photos &amp; video <em>(optional — add as many as you like)</em></span>{work.media.length > 0 && <div className="media-manager-grid">{work.media.map(item => <div className="media-manager-item" key={item.id}>{item.type === 'video' ? <span className="thumb-video">▶</span> : <img src={item.src} alt=""/>}<button type="button" onClick={() => onRemoveMedia(item.id)} aria-label="Remove this media">×</button></div>)}</div>}<div className="media-upload-row"><label className="media-upload-button">Add images<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={onAddImages} disabled={reading}/></label><label className="media-upload-button">Upload video<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={onAddVideo} disabled={reading}/></label></div><p className="stage-hint">Photos: PNG, JPEG, or WebP, up to 500 KB each. Video: MP4, WebM, or MOV, up to 50 MB. You can add media later too — nothing here is required.</p></div>
    <label className="full">Or link an already-hosted video (optional)<div className="video-link-row"><input type="url" placeholder="https://… direct link to a video file" value={videoUrl} onChange={event => setVideoUrl(event.target.value)}/><button type="button" onClick={onAddVideoLink}>Add</button></div></label>
  </div><footer><button type="button" onClick={onClose}>Cancel</button><StageButton type="submit" disabled={busy || reading}>Save portfolio item</StageButton></footer></form></div>
}

const RECAP_LABELS = isArtist => ([
  ['newProfileViews', 'profile views'],
  ['newFollowers', 'new followers'],
  ['newApplications', isArtist ? 'roles applied to' : 'new applications'],
  ['newBookings', 'bookings'],
  ['newReviews', 'reviews'],
])

function WeeklyRecap({ recap, isArtist }) {
  if (!recap) return null
  return <section className="recap-panel"><div className="panel-heading"><div><p>LAST 7 DAYS</p><h2>Your weekly recap</h2></div></div><div className="recap-grid">{RECAP_LABELS(isArtist).map(([key, label]) => <div className="recap-tile" key={key}><strong>{recap[key] || 0}</strong><span>{label}</span></div>)}</div></section>
}

function AvailabilityCalendar({ profile, mutate, busy }) {
  const [date, setDate] = useState('')
  const dates = [...(profile.unavailableDates || [])].sort()
  async function add(event) {
    event.preventDefault()
    if (!date) return
    if (await mutate('/profile/availability/toggle', 'POST', { date })) setDate('')
  }
  return <section className="availability-panel"><div className="panel-heading"><div><p>AVAILABILITY</p><h2>Dates you're not free.</h2><span className="stage-hint">Organizations booking you can see these before they reach out. Anything not listed reads as available.</span></div></div><form className="availability-form" onSubmit={add}><input type="date" aria-label="Date to mark unavailable" value={date} min={new Date().toISOString().slice(0, 10)} onChange={event => setDate(event.target.value)}/><StageButton type="submit" disabled={busy || !date}>Mark unavailable</StageButton></form>{dates.length > 0 ? <div className="availability-chips">{dates.map(d => <span className="availability-chip" key={d}>{d}<button type="button" aria-label={`Remove ${d}`} disabled={busy} onClick={() => mutate('/profile/availability/toggle', 'POST', { date: d })}>×</button></span>)}</div> : <Empty>No unavailable dates marked yet.</Empty>}</section>
}

function ReferralBox({ user, profile }) {
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/register?ref=${user.id}`
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard unavailable */ }
  }
  return <section className="referral-panel"><div className="panel-heading"><div><p>INVITE OTHERS</p><h2>Grow Stage, together.</h2><span className="stage-hint">Share your link — when someone joins through it, it counts toward your referrals.</span></div></div><div className="referral-row"><input readOnly value={link} aria-label="Your referral link" onFocus={event => event.target.select()}/><StageButton variant="secondary" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</StageButton></div><p className="stage-hint">{profile.referralCount} referral{profile.referralCount === 1 ? '' : 's'} so far.</p></section>
}

// A plain list of people, each linking through to their full profile card —
// used for followers, following, and recent profile viewers alike, so one
// component covers every "who" behind a stat on the profile page.
function PeopleListModal({ title, people, loading, error, emptyText, onClose, renderMeta }) {
  return <div className="artist-detail-backdrop" onClick={onClose}><div className="people-list-modal" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}><button className="artist-detail-close" onClick={onClose} aria-label="Close">×</button><h2>{title}</h2><ErrorNotice error={error}/>{loading ? <Empty>Loading…</Empty> : people.length ? <ul className="people-list">{people.map(person => <li key={person.id}><Link to={`/search?person=${person.id}`} onClick={onClose}><StageAvatar initials={initials(person.name)} src={person.photo}/><div><b>{person.name}</b><span>{person.craft}{person.location ? ` · ${person.location}` : ''}</span></div></Link>{renderMeta && <small>{renderMeta(person)}</small>}</li>)}</ul> : <Empty>{emptyText}</Empty>}</div></div>
}

const LIST_CONFIG = {
  followers: { path: '/profile/followers', title: 'Followers', emptyText: 'No followers yet.' },
  following: { path: '/profile/following', title: 'Following', emptyText: 'Not following anyone yet.' },
  viewers: { path: '/profile/viewers', title: 'Profile views', emptyText: 'No profile views yet.', renderMeta: person => dateLabel(person.viewed_at) },
}

// A short status feed on a profile — "share something with your followers."
// Exported so the same composer-plus-list can render read-only wherever
// someone else's profile is viewed (PersonDetail), not just on your own.
export function ProfileUpdates({ userId, canPost }) {
  const { mutate, busy } = useWorkspace()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [draftText, setDraftText] = useState('')

  async function load() {
    setLoading(true)
    try { const data = await api(`/profile/${userId}/posts`); setPosts(data.posts); setListError(null) }
    catch (fetchError) { setListError(fetchError) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [userId])

  async function share(event) {
    event.preventDefault()
    if (!draftText.trim()) return
    if (await mutate('/profile/posts', 'POST', { body: draftText.trim() })) { setDraftText(''); load() }
  }
  async function applaud(post) {
    const updated = await mutate(`/profile/posts/${post.id}/applause`, 'PUT', { applauded: !post.applauded })
    if (updated) setPosts(current => current.map(item => item.id === post.id ? updated : item))
  }
  async function remove(post) {
    if (await mutate(`/profile/posts/${post.id}`, 'DELETE')) setPosts(current => current.filter(item => item.id !== post.id))
  }
  return <section className="updates-panel"><div className="panel-heading"><div><p>UPDATES</p><h2>{canPost ? 'Share something with your followers.' : 'Recent updates'}</h2></div></div>
    {canPost && <form className="update-composer" onSubmit={share}><textarea maxLength={1000} placeholder="What's happening with your work?" value={draftText} onChange={event => setDraftText(event.target.value)}/><StageButton type="submit" disabled={busy || !draftText.trim()}>Share</StageButton></form>}
    <ErrorNotice error={listError}/>
    {loading ? <Empty>Loading updates…</Empty> : posts.length ? <div className="updates-list">{posts.map(post => <article className="profile-update" key={post.id}><p>{post.body}</p><footer><button type="button" disabled={busy} onClick={() => applaud(post)}>{post.applauded ? 'Applauded' : 'Applaud'} {post.likes}</button><small>{dateLabel(post.created_at)}</small>{canPost && <button type="button" className="profile-update-remove" disabled={busy} aria-label="Remove this update" onClick={() => remove(post)}>Remove</button>}</footer></article>)}</div> : <Empty>{canPost ? 'Nothing shared yet. Your first update will show up here for your followers.' : 'No updates shared yet.'}</Empty>}
  </section>
}

export function Profile() {
  const { user, profile, mutate, busy, error } = useWorkspace()
  const [draft, setDraft] = useState(profile)
  const [notice, setNotice] = useState('')
  const [localError, setLocalError] = useState(null)
  const [work, setWork] = useState(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [reading, setReading] = useState(false)
  const [listModal, setListModal] = useState(null)
  const isArtist = user.role === 'artist'
  async function openList(key) {
    const config = LIST_CONFIG[key]
    setListModal({ key, people: [], loading: true, error: null })
    try { const data = await api(config.path); setListModal({ key, people: data.people, loading: false, error: null }) }
    catch (fetchError) { setListModal({ key, people: [], loading: false, error: fetchError }) }
  }
  const update = event => { setDraft(current => ({ ...current, [event.target.name]: event.target.value })); setNotice('') }
  async function save(next) {
    setNotice('')
    const result = await mutate('/profile', 'PUT', next)
    if (result) { setDraft(result); setNotice('Your profile is saved.'); return true }
    return false
  }
  async function photo(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setLocalError(null); setReading(true)
    try { const image = await readImage(file); setDraft(current => ({ ...current, photo: image })); setNotice('Photo selected. Save your profile to publish it.') }
    catch (error) { setLocalError(error) }
    finally { setReading(false) }
  }
  function openNewWork() { setVideoUrl(''); setLocalError(null); setWork(emptyWork()) }
  function openEditWork(item) { setVideoUrl(''); setLocalError(null); setWork({ ...item, media: item.media || [] }) }
  async function saveWork(event) {
    event.preventDefault()
    if (!work.title.trim()) { setLocalError(new Error('Give this portfolio item a title.')); return }
    const next = { ...work, title: work.title.trim() }
    const portfolio = draft.portfolio.some(item => item.id === next.id) ? draft.portfolio.map(item => item.id === next.id ? next : item) : [...draft.portfolio, next]
    if (await save({ ...draft, portfolio })) setWork(null)
  }
  async function addWorkImages(event) {
    const files = event.target.files
    if (!files || !files.length) return
    setLocalError(null); setReading(true)
    try {
      const images = await readImages(files)
      setWork(current => ({ ...current, media: [...current.media, ...images.map(src => ({ id: crypto.randomUUID(), src, type: 'image' }))] }))
    } catch (readError) { setLocalError(readError) }
    finally { setReading(false); event.target.value = '' }
  }
  async function addWorkVideo(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setLocalError(null); setReading(true)
    try {
      const src = await readVideo(file)
      setWork(current => ({ ...current, media: [...current.media, { id: crypto.randomUUID(), src, type: 'video' }] }))
    } catch (readError) { setLocalError(readError) }
    finally { setReading(false); event.target.value = '' }
  }
  function removeWorkMedia(id) { setWork(current => ({ ...current, media: current.media.filter(item => item.id !== id) })) }
  function addWorkVideoLink() {
    if (!videoUrl.trim()) return
    setWork(current => ({ ...current, media: [...current.media, { id: crypto.randomUUID(), src: videoUrl.trim(), type: 'video' }] }))
    setVideoUrl('')
  }
  return <div className="workspace-content profile-page"><PageTitle eyebrow="YOUR PROFESSIONAL PROFILE" title={profile.name} copy={`${profile.craft} · ${profile.location}`}/><ErrorNotice error={localError || error}/>{notice && <p className="profile-notice" role="status">{notice}</p>}<section className="profile-hero"><div className="profile-photo">{draft.photo ? <img src={draft.photo} alt={draft.name}/> : profile.initials}<label className="photo-edit">Change<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || reading} onChange={photo}/></label>{draft.photo && <button className="photo-remove" onClick={() => { setDraft(current => ({ ...current, photo: '' })); setNotice('Photo removed from draft. Save your profile to confirm.') }}>Remove</button>}</div><div><span className="availability">{profile.availability}</span>{profile.openToCollabs && <span className="collab-badge">Open to collabs</span>}<RatingBadge rating={profile.rating} count={profile.ratingCount}/>{profile.completionRate != null && <span className="completion-badge">{profile.completionRate}% booking completion</span>}{profile.avgResponseHours != null && <span className="responsiveness-badge">Avg response {profile.avgResponseHours}h{profile.responsivenessStreak > 0 ? ` · ${profile.responsivenessStreak} in a row` : ''}</span>}{profile.featured && <span className="featured-badge">★ Featured</span>}<h2>Your story, in your own words.</h2><p>{profile.bio || 'Add a short introduction so collaborators can get to know your work.'}</p><div className="profile-metrics"><button type="button" className="profile-metric-link" onClick={() => openList('followers')}><b>{profile.followers}</b><small>followers</small></button><button type="button" className="profile-metric-link" onClick={() => openList('following')}><b>{profile.following}</b><small>following</small></button><a className="profile-metric-link" href="#portfolio-section"><b>{profile.portfolio.length}</b><small>portfolio items</small></a><button type="button" className="profile-metric-link" onClick={() => openList('viewers')}><b>{profile.profileViews}</b><small>profile views</small></button></div></div></section>
    {isArtist && profile.agency && <section className="agency-panel"><div><p>REPRESENTED BY</p><h2>{profile.agency.name}</h2></div><StageButton variant="secondary" disabled={busy} onClick={() => mutate('/agency/leave', 'POST')}>Leave roster</StageButton></section>}
    <ProfileUpdates userId={user.id} canPost/>
    <ReferralBox user={user} profile={profile}/>
    <WeeklyRecap recap={profile.recap} isArtist={isArtist}/>
    {isArtist && <AvailabilityCalendar profile={profile} mutate={mutate} busy={busy}/>}
    <form className="stage-profile-form" onSubmit={event => { event.preventDefault(); save(draft) }}><div className="production-fields">{[['name', 'Professional name', 100], ['craft', 'Primary craft / organization type', 100], ['location', 'Location', 150], ['languages', 'Languages', 200], ['availability', 'Availability', 150]].map(([name, label, max]) => <label key={name}>{label}<input name={name} value={draft[name]} onChange={update} maxLength={max} required={['name', 'craft', 'location'].includes(name)}/></label>)}<label className="full">About your work<textarea name="bio" value={draft.bio} onChange={update} maxLength={2000}/></label></div><p className="stage-hint">Profile images: PNG, JPEG, or WebP, up to 500 KB.</p><StageButton type="submit" disabled={busy || reading}>Save profile</StageButton></form>
    <section className="portfolio-section" id="portfolio-section"><div className="panel-heading"><div><p>PORTFOLIO</p><h2>Show the work you're proud of.</h2><span className="portfolio-subhead">Rehearsal photos, a performance still, a poster, a self-tape — anything that represents your craft. You do not need a professional credit to add something here. Feature up to 3 pieces to lead with your best work.</span></div><button className="portfolio-upload" onClick={openNewWork}>Add portfolio item</button></div><div className="portfolio-grid">{draft.portfolio.map(item => <article className={`portfolio-card${item.featured ? ' is-featured' : ''}`} key={item.id}><PortfolioMedia media={item.media} title={item.title}/><div className="portfolio-copy">{metaLine(item) && <span>{metaLine(item)}</span>}<h3>{item.title}{item.featured && <span className="featured-badge">★</span>}</h3>{item.description && <p>{item.description}</p>}</div><button className="portfolio-feature-toggle" disabled={busy} onClick={() => save({ ...draft, portfolio: draft.portfolio.map(entry => entry.id === item.id ? { ...entry, featured: !entry.featured } : entry) })}>{item.featured ? 'Unfeature' : 'Feature'}</button><button className="portfolio-edit" onClick={() => openEditWork(item)}>Edit</button><button className="portfolio-remove" disabled={busy} aria-label={`Remove ${item.title}`} onClick={() => save({ ...draft, portfolio: draft.portfolio.filter(entry => entry.id !== item.id) })}>×</button></article>)}</div>{!draft.portfolio.length && <Empty>Add your first portfolio item — rehearsal photos, a performance still, or a poster all count. No prior professional credit needed.</Empty>}</section>
    {work && <PortfolioForm work={work} setWork={setWork} onSubmit={saveWork} onClose={() => setWork(null)} onAddImages={addWorkImages} onAddVideo={addWorkVideo} onRemoveMedia={removeWorkMedia} videoUrl={videoUrl} setVideoUrl={setVideoUrl} onAddVideoLink={addWorkVideoLink} busy={busy} reading={reading} error={localError || error}/>}
    {listModal && <PeopleListModal title={LIST_CONFIG[listModal.key].title} people={listModal.people} loading={listModal.loading} error={listModal.error} emptyText={LIST_CONFIG[listModal.key].emptyText} renderMeta={LIST_CONFIG[listModal.key].renderMeta} onClose={() => setListModal(null)}/>}
  </div>
}

// Reached from the AGENCY_INVITE notification's link (/settings?agencyInvite=<agencyId>)
// — a lightweight accept/decline strip rather than a whole separate page,
// since it is something an artist only sees when they actually have a
// pending invite to respond to.
function AgencyInviteStrip() {
  const { mutate, busy } = useWorkspace()
  const [params, setParams] = useSearchParams()
  const agencyId = params.get('agencyInvite')
  const [resolved, setResolved] = useState(false)
  if (!agencyId || resolved) return null
  async function respond(accept) {
    if (await mutate('/agency/respond', 'POST', { agencyId, accept })) { setResolved(true); setParams({}, { replace: true }) }
  }
  return <section className="agency-invite-strip"><div><p>ROSTER INVITE</p><h2>An agency invited you to join their roster.</h2></div><div className="agency-invite-actions"><StageButton disabled={busy} onClick={() => respond(true)}>Accept</StageButton><StageButton variant="secondary" disabled={busy} onClick={() => respond(false)}>Decline</StageButton></div></section>
}

export function Settings() {
  const { user, profile, mutate, busy, error } = useWorkspace()
  const [saved, setSaved] = useState(false)
  const [settings, setSettings] = useState({ visibility: profile.visibility, opportunity_alerts: profile.opportunity_alerts, community_alerts: profile.community_alerts, openToCollabs: profile.openToCollabs, featured: profile.featured })
  const change = (key, value) => { setSettings(current => ({ ...current, [key]: value })); setSaved(false) }
  return <div className="workspace-content"><PageTitle eyebrow="SETTINGS" title="Shape your Stage." copy="Control discovery and in-app activity alerts."/><ErrorNotice error={error}/>{user.role === 'artist' && <AgencyInviteStrip/>}<form className="settings-card" onSubmit={async event => { event.preventDefault(); if (await mutate('/settings', 'PUT', settings)) setSaved(true) }}><h2>Professional preferences</h2><label><span>Profile visibility</span><select value={settings.visibility} onChange={event => change('visibility', event.target.value)}><option value="public">Visible to Stage members</option><option value="organizations">Only organizations</option><option value="private">Private</option></select></label><p className="stage-hint">Your submitted applications remain visible to their casting teams. Existing conversations remain available.</p>{user.role === 'artist' && <label className="switch-row"><span>Open to collaborations <small>Shown as a badge on your profile and as a filter in Discover talent.</small></span><input type="checkbox" checked={settings.openToCollabs} onChange={event => change('openToCollabs', event.target.checked)}/></label>}<label className="switch-row"><span>Feature my profile <small>Bumps you toward the top of search and discovery results.</small></span><input type="checkbox" checked={settings.featured} onChange={event => change('featured', event.target.checked)}/></label><label className="switch-row"><span>New opportunity alerts</span><input type="checkbox" checked={settings.opportunity_alerts} onChange={event => change('opportunity_alerts', event.target.checked)}/></label><label className="switch-row"><span>Comment activity alerts</span><input type="checkbox" checked={settings.community_alerts} onChange={event => change('community_alerts', event.target.checked)}/></label><StageButton disabled={busy} type="submit">{saved ? 'Preferences saved' : 'Save preferences'}</StageButton></form></div>
}
