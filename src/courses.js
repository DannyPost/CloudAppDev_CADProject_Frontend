//course catalogue, search and booking functionality
//adapted from CRUD App App.js
//React state management and data retrieval 
//form inputs and event handling 
//conditional rendering and displaying lists 
//course and booking endpoints based on CourseReady backend main.py
//booking functionality based on bookings.py and schemas.py

import { useState } from 'react';
import { Loading, request, useData } from './api';

const pageSize = 6;
const paymentLabels = { online: 'Online', cash: 'Cash', both: 'Online or cash' };

export function price(value) {
  return Number(value) === 0 ? 'Free' : '€' + Number(value).toFixed(2);
}

function CourseInfo({ course }) {
  return (
    <div className="facts">
      <span>{course.capacity} {course.capacity === 1 ? 'place' : 'places'} in total</span>
      {Number(course.price) > 0 && <span>{paymentLabels[course.payment_mode]}</span>}
    </div>
  );
}

export default function Courses({ search, setSearch, openCourse }) {
  const { term, offset } = search;
  const [text, setText] = useState(term);

  //fetch one extra course to check if another page exists
  const path = term ? '/search/' + encodeURIComponent(term)
    : '/courses/?skip=' + offset + '&limit=' + (pageSize + 1);

  const result = useData(path);
  const start = term ? offset : 0;
  const courses = result.data?.slice(start, start + pageSize);
  const more = result.data?.length > start + pageSize;

  function submit(event) {
    event.preventDefault();

    const keyword = text.trim();

    if (keyword === term && offset === 0) result.reload();

    setSearch({ term: keyword, offset: 0 });
  }

  return (
    <>
      <div className="intro">
        <h1>Find your next course</h1>
        <p>Browse courses and book a place with a tutor.</p>

        <form className="search" role="search" onSubmit={submit}>
          <input type="search" aria-label="Search courses" placeholder="Search by course name"
            value={text} onChange={event => setText(event.target.value)} />

          <button type="submit">Search</button>
        </form>
      </div>

      <section>
        <div className="bar">
          <h2>{term ? 'Results for “' + term + '”' : 'Available courses'}</h2>

          {term && (
            <button className="link" onClick={() => {
              setText('');
              setSearch({ term: '', offset: 0 });
            }}>Clear search</button>
          )}
        </div>

        {!courses ? <Loading result={result} /> : courses.length === 0 ? (
          <div className="empty">
            <h3>{term ? 'No matching courses' : 'No courses listed yet'}</h3>
            <p>{term ? 'Try another course name.' : 'New courses will appear here as tutors publish them.'}</p>
          </div>
        ) : (
          <div className="catalogue">
            {courses.map(course => (
              <article className="card" key={course.id}>
                <div className="bar">
                  <h3 id={'course-' + course.id}>{course.name}</h3>
                  <strong className="price">{price(course.price)}</strong>
                </div>

                {course.description && <p>{course.description}</p>}

                <CourseInfo course={course} />

                <button className="outline" aria-describedby={'course-' + course.id}
                  onClick={() => openCourse(course.id)}>View details</button>
              </article>
            ))}
          </div>
        )}

        {(offset > 0 || more) && (
          <div className="actions pager">
            <button className="outline" disabled={!offset}
              onClick={() => setSearch({ term, offset: offset - pageSize })}>Previous</button>

            <span>Page {offset / pageSize + 1}</span>

            <button className="outline" disabled={!more}
              onClick={() => setSearch({ term, offset: offset + pageSize })}>Next</button>
          </div>
        )}

        {term && result.data?.length === 100 && <p>Showing the first 100 matches. Refine your search to narrow the results.</p>}
      </section>
    </>
  );
}

export function CourseDetails({ id, session, show, run }) {
  const path = '/courses/' + id;
  const course = useData(path);
  const spaces = useData(path + '/availability');
  const student = session?.user.role === 'student';
  const bookings = useData(student ? '/bookings/mine' : null, session);

  //check whether the student has registered interest
  const interests = useData(student ? '/interests/mine' : null, session);
  const saved = interests.data?.some(item => item.course_id === id);

  //register or remove interest in a course
  async function changeInterest() {
    try {
      await request(saved ? 'DELETE' : 'POST', path + '/interest', session);

      show('details', saved ? 'Interest removed.' : 'Interest registered.');
    } finally {
      interests.reload();
    }
  }

  const current = bookings.data?.find(item => item.course_id === id);
  const waiting = spaces.data?.available === 0;

  async function book() {
    try {
      //only send true after the student explicitly chooses to wait
      const result = await request('POST', '/bookings/', session, {
        course_id: id, join_waitlist: waiting
      });

      show('student', result.status === 'confirmed' ? 'Your place is confirmed.' : 'You joined the waiting list.');

    } catch (error) {
      //a different student may have booked the last place
      spaces.reload();
      bookings.reload();

      throw error;
    }
  }

  function bookingAction() {
    if (!course.data.tutor_id) return <p>Booking is unavailable until a tutor is assigned.</p>;

    if (!session) return <button onClick={() => show('login')}>Log in to book</button>;

    if (!student) return <p>Only student accounts can book a course.</p>;

    if (!bookings.data) return <Loading result={bookings} />;

    if (current) {
      return (
        <div className="actions">
          <span>{current.status === 'confirmed' ? 'You have a place.' : 'You are on the waiting list.'}</span>

          <button onClick={() => show('student')}>View my bookings</button>
        </div>
      );
    }

    return (
      <>
        {waiting && <p>The course is full. If a place opens, the first person waiting gets it.</p>}

        <button onClick={() => run(book)}>
          {waiting ? 'Join waiting list' : 'Book a place'}
        </button>

        <p className="hint">
          Registering interest saves the course without reserving a place.
        </p>

        {interests.data ? (
          <button className="outline" onClick={() => run(changeInterest)}>
            {saved ? 'Remove interest' : 'Register interest'}
          </button>
        ) : <Loading result={interests} />}
      </>
    );
  }

  return (
    <section>
      <button className="link back" onClick={() => show('browse')}>
        ← Back to courses
      </button>

      {!course.data ? <Loading result={course} /> : (
        <article className="panel detail">
          <div className="bar">
            <h1>{course.data.name}</h1>
            <strong className="price">{price(course.data.price)}</strong>
          </div>

          <p>{course.data.description}</p>

          <CourseInfo course={course.data} />

          {!spaces.data ? <Loading result={spaces} /> : (
            <>
              <div className="bar availability">
                <strong>{spaces.data.available} available · {spaces.data.waitlisted} waiting</strong>

                <button className="link" onClick={() => {
                  spaces.reload();

                  if (student) bookings.reload();
                }}>Refresh availability</button>
              </div>

              {bookingAction()}
            </>
          )}
        </article>
      )}
    </section>
  );
}