//student booking dashboard
//adapted from CRUD App frontend App.js
//React state management
//delete operation
//conditional rendering and displaying lists
//booking endpoints based on CourseReady backend main.py
//booking cancellation and waiting lists based on bookings.py
//booking response structure based on schemas.py

import { useState } from 'react';
import { Loading, request, useData } from './api';
import { price } from './courses';

export default function Student({ session, show, run, openCourse }) {
  const interests = useData('/interests/mine', session);

  //remove a course from the students saved interests
  async function removeInterest(id) {
    try {
      await request('DELETE', '/courses/' + id + '/interest', session);

      show('student', 'Interest removed.');
    } finally {
      interests.reload();
    }
  }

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

      <p className="hint">
        Refresh to check whether a waiting list place has been confirmed.
      </p>

      <p className="hint">
        Open History &amp; payments for payments, receipts and refunds.
        Cancelling reverses simulated payments. Your tutor returns any cash you paid.
      </p>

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
                <p>
                  {waiting ? 'Give up your position on the waiting list?' : 'Cancel this booking and release your place?'}
                </p>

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

      <h2>My interests</h2>

      {!interests.data ? <Loading result={interests} /> : interests.data.length === 0 ? (
        <p>No saved interests.</p>
      ) : interests.data.map(item => (
        <article className="panel bar" key={item.course_id}>
          <button className="link" onClick={() => openCourse(item.course_id)}>
            {item.course_name}
          </button>

          <button className="outline" onClick={() => run(() => removeInterest(item.course_id))}>
            Remove interest
          </button>
        </article>
      ))}
    </section>
  );
}