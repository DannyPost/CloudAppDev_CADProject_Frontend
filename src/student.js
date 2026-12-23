//student booking dashboard
//adapted from CRUD App frontend App.js
//React state management lines 9-13
//delete operation lines 61-69
//conditional rendering and displaying lists lines 113-131
//booking endpoints based on CourseReady backend main.py
//booking cancellation and waiting lists based on bookings.py
//booking response structure based on schemas.py

import { useState } from 'react';
import { Loading, request, useData } from './api';
import { price } from './courses';

export default function Student({ session, show, run }) {
  const bookings = useData('/bookings/mine', session);
  const [confirmId, setConfirmId] = useState(null);

  async function cancel(booking) {
    await request('DELETE', '/bookings/' + booking.id, session);

    setConfirmId(null);
    bookings.reload();

    show('student', booking.status === 'confirmed' ? 'Booking cancelled.' : 'You left the waiting list.');
  }

  return (
    <section>
      <div className="bar">
        <h1>My bookings</h1>

        <button className="outline" onClick={() => {
          setConfirmId(null);
          bookings.reload();
        }}>Refresh bookings</button>
      </div>

      <p className="hint">Refresh to check whether a waiting list place has been confirmed.</p>

      {!bookings.data ? <Loading result={bookings} /> : bookings.data.length === 0 ? (
        <div className="empty">
          <h3>No active bookings</h3>

          <button onClick={() => show('browse')}>Find a course</button>
        </div>
      ) : bookings.data.map(booking => {
        const waiting = booking.status === 'waitlisted';

        return (
          <article className="panel" key={booking.id}>
            <div className="bar">
              <h3>{booking.course_name}</h3>

              <span className={'badge ' + booking.status}>
                {waiting ? 'Waitlisted' : 'Confirmed'}
              </span>
            </div>

            <p>Price at booking · {price(booking.price_at_booking)}</p>

            {confirmId === booking.id ? (
              <div className="confirm">
                <p>{waiting ? 'Give up your position on the waiting list?' : 'Cancel this booking and release your place?'}</p>

                <div className="actions">
                  <button className="danger" onClick={() => run(() => cancel(booking))}>
                    {waiting ? 'Confirm leaving' : 'Confirm cancellation'}
                  </button>

                  <button className="outline" onClick={() => setConfirmId(null)}>
                    Keep my place
                  </button>
                </div>
              </div>
            ) : (
              <button className="link remove" onClick={() => setConfirmId(booking.id)}>
                {waiting ? 'Leave waiting list' : 'Cancel booking'}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}