//booking history and administration dashboard
//adapted from CRUD App frontend App.js
//React state management 
//conditional rendering and displaying lists 
//pagination adapted from frontend courses.js 
//booking history based on backend payments.py 
//booking history structures based on schemas.py 
//admin reporting based on management.py  
//admin response structures based on schemas.py 

import { useState } from 'react';
import { Loading, useData } from './api';
import { price } from './courses';
import Payment, { date } from './payments';

const size = 10;

const labels = {
  unpaid: 'Unpaid',
  free: 'Free',
  paid: 'Paid',
  void: 'No payment due',
  refund_pending: 'Cash refund pending',
  refunded: 'Refunded'
};

function Records({ path, session, empty, children }) {
  const [skip, setSkip] = useState(0);

  //one extra row tells us whether another page exists
  const rows = useData(path + '?skip=' + skip + '&limit=' + (size + 1), session);

  if (!rows.data) return <Loading result={rows} />;

  return (
    <>
      {rows.data.length === 0 && <p className="empty">{empty}</p>}

      {rows.data.slice(0, size).map(item => (
        <article className="panel" key={item.booking_id}>
          <div className="bar">
            <h2>{item.course_name}</h2>

            <strong>#{item.booking_id} · {price(item.price_at_booking)}</strong>
          </div>

          {children(item, rows.reload)}
        </article>
      ))}

      {(skip > 0 || rows.data.length > size) && (
        <div className="bar">
          <button disabled={!skip} onClick={() => setSkip(skip - size)}>
            Previous
          </button>

          <span>Page {skip / size + 1}</span>

          <button disabled={rows.data.length <= size} onClick={() => setSkip(skip + size)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}

//display booking history for students and tutors
export function History({ session, run, show }) {
  const [version, setVersion] = useState(0);
  const tutor = session.user.role === 'tutor';

  return (
    <section>
      <div className="bar">
        <h1>History &amp; payments</h1>

        <button className="outline" onClick={() => setVersion(version + 1)}>
          Refresh history
        </button>
      </div>

      <p className="hint">
        Prices and payment options reflect the original booking. Online payments are simulated.
      </p>

      <Records key={version} path={tutor ? '/tutor/bookings' : '/bookings/history'}
        session={session} empty="No booking history yet.">

        {(item, reload) => (
          <>
            {tutor && <p>{item.student_name} · Student #{item.student_id}</p>}

            <p>Booked {date(item.created_at)}</p>

            {item.cancelled_at != null && <p>Cancelled {date(item.cancelled_at)}</p>}

            <p className="facts">
              <span className={'badge ' + item.status}>{item.status}</span>

              <strong>{labels[item.payment_status]}</strong>

              {item.method === 'online' ? 'Online (simulated)' : item.method === 'cash' ? 'Cash' : ''}
            </p>

            <Payment {...{ item, session, run, show, reload }} />
          </>
        )}
      </Records>
    </section>
  );
}

//statistics displayed on the admin dashboard
const totals = {
  students: 'Students',
  tutors: 'Tutors',
  courses: 'Courses',
  interests: 'Interests',
  confirmed: 'Confirmed',
  waitlisted: 'Waitlisted',
  cancelled: 'Cancelled',
  pending_cash_refunds: 'Pending cash refunds'
};

//read only administration dashboard
export function Admin({ session }) {
  const report = useData('/admin/summary', session);

  if (!report.data) return <Loading result={report} />;

  return (
    <section>
      <div className="bar">
        <h1>Admin overview</h1>

        <button className="outline" onClick={report.reload}>
          Refresh report
        </button>
      </div>

      <dl className="totals">
        {Object.entries(totals).map(([field, label]) => (
          <div key={field}>
            <dt>{label}</dt>
            <dd>{report.data[field]}</dd>
          </div>
        ))}
      </dl>

      <h2>Cash refunds to follow up</h2>

      <p className="hint">Only the course tutor can record a cash refund.</p>

      <Records path="/admin/refunds" session={session} empty="No outstanding cash refunds.">
        {item => (
          <p>
            {item.tutor_id ? 'Tutor #' + item.tutor_id : 'No tutor'} · Cancelled {date(item.cancelled_at)}
          </p>
        )}
      </Records>
    </section>
  );
}