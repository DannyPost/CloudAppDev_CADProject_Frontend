//code adapted from the module CRUD App
//reference: CRUD App/crud-app/frontend/src/App.js
//used React state management, useEffect, async functions and JSX rendering

import { useEffect, useRef, useState } from 'react';
import { History, Admin } from './history';
import { request, useData } from './api';
import Auth from './auth';
import Courses, { CourseDetails } from './courses';
import Student from './student';
import Tutor from './tutor';
import './app.css';

function App() {
  const [page, setPage] = useState('browse');
  const [courseId, setCourseId] = useState(null);
  const [search, setSearch] = useState({ term: '', offset: 0 });
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const alert = useRef(null);
  const currentToken = useRef(null);

  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);

  function show(next, notice = '') {
    setError('');
    setMessage(notice);
    setPage(next);

    if (next === 'browse' || next === 'student' || next === 'tutor') {
      setCourseId(null);
    }
  }

  //keep the bearer token in memory and clear private screens on expiry
  function signedIn(user, login) {
    currentToken.current = login.access_token;

    const expire = () => {
      if (currentToken.current !== login.access_token) return;

      currentToken.current = null;
      setSession(null);

      show('login', 'Your session expired. Please log in again.');
    };

    setSession({
      user,
      token: login.access_token,
      seconds: login.expires_in,
      expire
    });

    show(courseId ? 'details' : 'browse', 'Welcome, ' + user.name + '.');
  }

  useEffect(() => {
    if (!session) return;

    const timer = setTimeout(session.expire, session.seconds * 1000);

    return () => clearTimeout(timer);
  }, [session]);

  //disable duplicate submissions until the server has replied
  async function run(action) {
    if (busy) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await action();
    } catch (err) {
      if (!session || err.response?.status !== 401) setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await request('POST', '/logout', session);

      show('browse', 'You have logged out.');
    } catch (err) {
      if (err.response?.status !== 401) {
        show('browse');
        setError('Signed out on this device. The server could not confirm logout.');
      }
    } finally {
      currentToken.current = null;
      setSession(null);
    }
  }

  function openCourse(id) {
    setCourseId(id);
    show('details');
  }

  const role = session?.user.role;

  //only the backend can grant access to the report
  const report = useData(session ? '/admin/summary' : null, session);

  const shared = { session, run, show };

  return (
    <div className="App">
      <header>
        <button className="brand" disabled={busy} onClick={() => show('browse')}>
          CourseReady
        </button>

        <nav aria-label="Main navigation">
          <button className="link" disabled={busy} onClick={() => show('browse')}>
            Browse courses
          </button>

          {session ? (
            <>
              <button disabled={busy} onClick={() => show(role)}>
                {role === 'tutor' ? 'My courses' : 'My bookings'}
              </button>

              <button className="link" disabled={busy} onClick={() => show('history')}>
                History &amp; payments
              </button>

              {report.data && (
                <button disabled={busy} onClick={() => show('admin')}>
                  Admin
                </button>
              )}

              <button disabled={busy} className="outline" onClick={() => run(logout)}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button className="outline" disabled={busy} onClick={() => show('login')}>
                Log in
              </button>

              <button disabled={busy} onClick={() => show('register')}>
                Register
              </button>
            </>
          )}
        </nav>
      </header>

      <main>
        {message && <p className="notice" role="status">{message}</p>}

        {error && (
          <p ref={alert} tabIndex={-1} className="notice error" role="alert">
            {error}
          </p>
        )}

        {busy && <p className="progress" role="status">Please wait…</p>}

        <fieldset className="workspace" disabled={busy}>
          {page === 'browse' && (
            <Courses search={search} setSearch={setSearch} openCourse={openCourse} />
          )}

          {(page === 'register' || page === 'login') && (
            <Auth key={page} registering={page === 'register'}
              signedIn={signedIn} run={run} show={show} />
          )}

          {page === 'details' && (
            <CourseDetails id={courseId} {...shared} />
          )}

          {page === 'student' && role === 'student' && (
            <Student openCourse={openCourse} {...shared} />
          )}

          {page === 'tutor' && role === 'tutor' && (
            <Tutor {...shared} />
          )}

          {page === 'history' && session && (
            <History {...shared} />
          )}

          {page === 'admin' && session && report.data && (
            <Admin session={session} />
          )}
        </fieldset>
      </main>
    </div>
  );
}

export default App;