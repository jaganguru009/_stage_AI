import { useCallback, useEffect, useRef, useState } from 'react'

// Stage now talks to a real backend (see the sibling `stage` project — Node,
// Express, MongoDB, Cloudinary). Every screen above this file calls api()
// exactly the same way it always did; only this file knows there's a network
// involved. The session itself lives in an httpOnly cookie the backend sets
// on login, so `credentials: 'include'` is all auth needs — there is no
// token for this file to store or attach by hand.
const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:4000').replace(/\/$/, '')

async function parseErrorResponse(res) {
  let message = 'Something went wrong. Please try again.'
  try { const data = await res.json(); if (data && data.message) message = data.message } catch { /* body wasn't JSON */ }
  const error = new Error(message)
  error.status = res.status
  return error
}

function networkError() {
  const error = new Error('Could not reach the Stage server. Make sure the backend is running and try again.')
  error.status = 0
  return error
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw networkError()
  }
  if (!res.ok) throw await parseErrorResponse(res)
  if (res.status === 204) return null
  return res.json()
}

export function useApiData(path, pollMs = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const request = useRef(0)
  const reload = useCallback(async () => {
    const current = ++request.current
    if (!path) { setState({ data: null, loading: false, error: null }); return }
    try {
      const data = await api(path)
      if (current === request.current) setState({ data, loading: false, error: null })
    } catch (error) {
      if (current === request.current) setState(previous => ({ ...previous, loading: false, error }))
    }
  }, [path])
  useEffect(() => {
    setState({ data: null, loading: Boolean(path), error: null })
    reload()
    const timer = pollMs ? setInterval(() => { if (!document.hidden) reload() }, pollMs) : null
    return () => { request.current += 1; if (timer) clearInterval(timer) }
  }, [reload, pollMs, path])
  return { ...state, reload }
}

export const initials = name => (name || '').split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase()
export const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']
const MAX_IMAGE_BYTES = 500 * 1024
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v']
const MAX_VIDEO_BYTES = 50 * 1024 * 1024

function extensionOf(file) {
  const match = /\.([a-zA-Z0-9]+)$/.exec(file?.name || '')
  return match ? match[1].toLowerCase() : ''
}

// Shared by readImage/readVideo — uploads one file to the backend, which
// stores it in Cloudinary and hands back a hosted URL. Every caller (profile
// photo, portfolio images, portfolio video) just stores whatever string this
// resolves to — they never knew or cared that this used to be a same-page
// base64 data URL instead of a real upload, so nothing above this file
// needed to change.
//
// A file is accepted if EITHER its browser-reported type OR its filename
// extension matches — browsers are surprisingly unreliable about reporting
// `file.type` for video (and sometimes image) files, since it depends on
// the OS's own file-type associations rather than the file's actual
// contents. An ordinary .mp4 commonly comes through with a blank or
// generic type on Windows; checking only `file.type` would reject plenty
// of genuinely valid files for a reason that has nothing to do with
// whether they're actually a video.
function uploadFile(file, allowedTypes, allowedExtensions, maxBytes, rejectMessage) {
  const matchesType = file && allowedTypes.includes(file.type)
  const matchesExtension = file && allowedExtensions.includes(extensionOf(file))
  if (!file || !(matchesType || matchesExtension) || file.size > maxBytes) {
    return Promise.reject(new Error(rejectMessage))
  }
  const form = new FormData()
  form.append('file', file)
  return fetch(`${API_BASE}/uploads`, { method: 'POST', credentials: 'include', body: form })
    .catch(() => { throw networkError() })
    .then(async res => {
      if (!res.ok) throw await parseErrorResponse(res)
      const data = await res.json()
      return data.url
    })
}

export function readImage(file) {
  return uploadFile(file, ALLOWED_IMAGE_TYPES, ALLOWED_IMAGE_EXTENSIONS, MAX_IMAGE_BYTES, 'Choose a PNG, JPEG, or WebP image smaller than 500 KB.')
}

// Uploads several images at once (for multi-image portfolio uploads). Every
// file must pass the same PNG/JPEG/WebP, 500 KB check readImage() applies.
export function readImages(fileList) {
  return Promise.all(Array.from(fileList || []).map(readImage))
}

// Uploads a single video file (a self-tape, a demo clip) the same way
// readImage uploads a photo — distinct limits, since a video needs far more
// headroom than a photo.
export function readVideo(file) {
  return uploadFile(file, ALLOWED_VIDEO_TYPES, ALLOWED_VIDEO_EXTENSIONS, MAX_VIDEO_BYTES, 'Choose an MP4, WebM, or MOV video smaller than 50 MB.')
}
