//adapted from the module CRUD App
//reference: CRUD App/crud-app/frontend/src/App.js
//used axios requests, API base URL, useState and useEffect for fetching data

import axios from 'axios';
import { useEffect, useState } from 'react';

//adapted from the module CRUD App frontend App.js 
const API_BASE = (process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

//reusable function for API requests with bearer token authentication
//handles expired sessions and backend validation errors
export async function request(method, path, session, data) {
  try {
    const response = await axios({
      method,
      url: API_BASE + path,
      headers: session ? { Authorization: 'Bearer ' + session.token } : {},
      data,
      timeout: 15000
    });
    return response.data;
  } catch (error) {
    if (session?.expire && error.response?.status === 401) {
      session.expire();
      throw error;
    }

    //FastAPI returns either a message or a list of invalid fields
    const detail = error.response?.data?.detail;
    if (Array.isArray(detail)) {
      throw new Error(detail.map(item => item.loc.slice(-1) + ': ' + item.msg).join(' '));
    }
    if (typeof detail === 'string') throw new Error(detail);
    if (error.response) throw new Error('The server could not complete your request. Please try again.');
    throw new Error('Could not reach CourseReady. Check your connection and try again.');
  }
}

//custom hook for fetching data and reloading results
//ignores late responses when the user changes page or search
export function useData(path, session) {
  const [result, setResult] = useState({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    request('GET', path, session)
      .then(data => {
        if (active) setResult({ path, session, version, data });
      })
      .catch(error => {
        if (active) setResult({ path, session, version, error: error.message });
      });
    return () => { active = false; };
  }, [path, session, version]);

  const current = result.path === path && result.version === version && result.session === session;
  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    reload: () => setVersion(value => value + 1)
  };
}

//displays loading status or an error message with a retry option
export function Loading({ result }) {
  if (result.error) {
    return (
      <div className="empty">
        <p role="alert">{result.error}</p>
        <button onClick={result.reload}>Try again</button>
      </div>
    );
  }
  return <p role="status">Loading…</p>;
}