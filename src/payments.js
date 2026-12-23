//payment rules and receipts follow payments.py and schemas.py
//payment processing refunds and receipts
//adapted from CRUD App frontend App.js:
//React state management
//API request patterns
//conditional rendering
//payment and refund functionality based on backend payments.py 
//receipt functionality based on backend payments.py 
//payment and receipt structures based on schemas.py 
//cancellation and refund rules based on bookings.py 

import { useState } from 'react';
import { Loading, request, useData } from './api';
import { price } from './courses';

export function date(seconds) {
  return seconds == null ? 'Date unavailable' : new Date(seconds * 1000).toLocaleString('en-IE');
}

function Receipt({ path, session }) {
  const receipt = useData(path, session);
  const file = useData(path + '.txt', session);
  const info = receipt.data;

  if (!info) return <Loading result={receipt} />;

  return (
    <section className="receipt">
      <h3>Receipt {info.reference}</h3>

      <p>{info.course_name} · {price(info.amount)} · {info.simulated ? 'Simulated online payment' : 'Cash'}</p>

      <p>Paid on {date(info.paid_at)}</p>

      {info.refunded_at != null && <p>Refunded on {date(info.refunded_at)}</p>}

      {info.payment_status === 'refund_pending' && <p>Cash refund pending</p>}

      {file.data ? (
        <a download={info.reference + '.txt'} href={'data:text/plain;charset=utf-8,' + encodeURIComponent(file.data)}>
          Download receipt
        </a>
      ) : <Loading result={file} />}
    </section>
  );
}

export default function Payment({ item, session, run, show, reload }) {
  const [confirm, setConfirm] = useState(false);
  const [open, setOpen] = useState(false);

  const path = '/bookings/' + item.booking_id;
  const tutor = session.user.role === 'tutor';
  const method = tutor ? 'cash' : 'online';

  const refund = tutor && item.status === 'cancelled' && item.method === 'cash'
    && item.payment_status === 'refund_pending';

  const payable = item.status === 'confirmed' && item.payment_status === 'unpaid'
    && Number(item.price_at_booking) > 0;

  const allowed = payable && ['both', method].includes(item.payment_mode);

  const hasReceipt = ['paid', 'refund_pending', 'refunded'].includes(item.payment_status);

  async function submit() {
    try {
      if (refund) {
        await request('POST', path + '/refund', session);

        show('history', 'Cash refund recorded.');
      } else {
        //the server uses the saved price and checks the account and booking
        await request('POST', path + '/pay', session, { method });

        show('history', tutor ? 'Cash payment recorded.' : 'Payment simulated. No money transferred.');
      }
    } finally {
      reload();
    }
  }

  return (
    <>
      {payable && !tutor && item.payment_mode !== 'online' && <p>Pay your tutor in person.</p>}

      {payable && tutor && !allowed && <p>Awaiting an online payment from the student.</p>}

      {(allowed || refund) && (confirm ? (
        <div className="confirm">
          <p>{refund ? 'Only confirm after returning the cash to the student.'
            : tutor ? 'Only confirm after receiving cash from this student.'
              : 'This is a simulation. No money will be transferred.'}</p>

          <div className="actions">
            <button onClick={() => run(submit)}>
              {refund ? 'I returned the cash' : tutor ? 'I received the cash' : 'Confirm simulation'}
            </button>

            <button className="outline" onClick={() => setConfirm(false)}>
              Go back
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)}>
          {refund ? 'Record cash refund' : tutor ? 'Record cash' : 'Simulate online payment'}
        </button>
      ))}

      {hasReceipt && (
        <>
          <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide receipt' : 'View receipt'}
          </button>

          {open && <Receipt path={path + '/receipt'} session={session} />}
        </>
      )}
    </>
  );
}