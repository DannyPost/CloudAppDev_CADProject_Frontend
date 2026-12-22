//student and tutor registration and login
//adapted React state management from CRUD App frontend App.js lines 9-13
//adapted form inputs from CRUD App frontend src/App.js lines 91-102
//registration and login fields based on CourseReady backend app/schemas.py
//API endpoints based on CourseReady backend main.py

import { useState } from 'react';
import { request } from './api';

//request fields match app/schemas.py, lines 17-53 in the CourseReady backend
export default function Auth({ registering, signedIn, run, show }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');

  function submit(event) {
    event.preventDefault();

    run(async () => {
      const credentials = { email: email.trim(), password };

      if (registering) {
        if (!name.trim()) throw new Error('Enter your name.');

        await request('POST', '/register', null, { ...credentials, role, name: name.trim() });

        show('login', 'Account created. Log in to continue.');
      } else {
        const login = await request('POST', '/login', null, credentials);

        const user = await request('GET', '/users/me', { token: login.access_token });

        signedIn(user, login);
      }
    });
  }

  return (
    <section className="panel auth">
      <h1>{registering ? 'Create your account' : 'Welcome back'}</h1>

      <form onSubmit={submit}>
        {registering && (
          <>
            <label>Name
              <input autoComplete="name" required maxLength={100} value={name}
                onChange={event => setName(event.target.value)} />
            </label>

            <label>Account type
              <select value={role} onChange={event => setRole(event.target.value)}>
                <option value="student">Student</option>
                <option value="tutor">Tutor</option>
              </select>
            </label>
          </>
        )}

        <label>Email
          <input type="email" autoComplete="email" value={email} required
            onChange={event => setEmail(event.target.value)} />
        </label>

        <label>Password
          <input type="password" autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 12 : 1} maxLength={128} required value={password}
            onChange={event => setPassword(event.target.value)} />
        </label>

        {registering && <small>Use at least 12 characters.</small>}

        <button type="submit">{registering ? 'Create account' : 'Sign in'}</button>
      </form>

      <button className="link" onClick={() => show(registering ? 'login' : 'register')}>
        {registering ? 'Already registered? Log in' : 'New to CourseReady? Create an account'}
      </button>
    </section>
  );
}