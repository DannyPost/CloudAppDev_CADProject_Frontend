//tutor dashboard and course management
//adapted from CRUD App frontend App.js
//React state management
//retrieving data from backend
//create update and delete operations
//editing and cancelling operations
//course form adapted from
//displaying records with edit and delete buttons
//course endpoints based on CourseReady backend main.py
//course validation based on schemas.py
//class list functionality based on bookings.py

import { useState } from 'react';
import { Loading, request, useData } from './api';
import { price } from './courses';

//the same form handles adding and editing, as in the module CRUD example
function CourseForm({ course, save, close }) {
  const [name, setName] = useState(course.name || '');
  const [description, setDescription] = useState(course.description || '');
  const [amount, setAmount] = useState(course.price ?? '');
  const [capacity, setCapacity] = useState(course.capacity ?? '');
  const [payment, setPayment] = useState(course.payment_mode || 'both');

  function submit(event) {
    event.preventDefault();

    save({
      name: name.trim(), description: description.trim() || null,
      price: amount, capacity: Number(capacity), payment_mode: payment
    });
  }

  return (
    <form className="panel editor" onSubmit={submit}>
      <h2>{course.id ? 'Edit course' : 'New course'}</h2>

      <label>Course name
        <input required maxLength={100} value={name}
          onChange={event => setName(event.target.value)} />
      </label>

      <label>Description
        <textarea maxLength={255} rows={3} value={description}
          onChange={event => setDescription(event.target.value)} />
      </label>

      <div className="fields">
        <label>Price (€)
          <input required type="number" min="0" max="99999999.99" step="0.01"
            value={amount} onChange={event => setAmount(event.target.value)} />
        </label>

        <label>Capacity
          <input required type="number" min="1" max="2147483647" step="1"
            value={capacity} onChange={event => setCapacity(event.target.value)} />
        </label>

        <label>Payment method
          <select value={payment} onChange={event => setPayment(event.target.value)}>
            <option value="both">Online or cash</option>
            <option value="cash">Cash only</option>
            <option value="online">Online only</option>
          </select>
        </label>
      </div>

      <div className="actions">
        <button type="submit">
          {course.id ? 'Save changes' : 'Create course'}
        </button>

        <button type="button" className="outline" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ClassList({ id, session }) {
  //retrieve the number of students interested in the course
  const interest = useData('/courses/' + id + '/interest', session);
  const roster = useData('/courses/' + id + '/bookings', session);

  if (!roster.data) return <Loading result={roster} />;

  function group(status, title) {
    const students = roster.data.filter(item => item.status === status);

    return (
      <div>
        <h4>{title} ({students.length})</h4>

        {students.length === 0 ? <p>No students</p> : (
          <ol>
            {students.map(item => (
              <li key={item.id}>{item.student_name}</li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  return (
    <section className="roster">
      <div className="columns">
        {group('confirmed', 'Confirmed')}
        {group('waitlisted', 'Waiting list')}
      </div>

      {interest.data ? (
        <p>Registered interest · {interest.data.count}</p>
      ) : <Loading result={interest} />}

      <button className="link" onClick={() => {
        roster.reload();
        interest.reload();
      }}>
        Refresh class list
      </button>
    </section>
  );
}

export default function Tutor({ session, run, show }) {
  const courses = useData('/courses/mine', session);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [rosterId, setRosterId] = useState(null);

  function edit(course) {
    setEditing(course);
    setDeleting(null);
    setRosterId(null);
    show('tutor');
  }

  async function save(values) {
    if (!values.name) throw new Error('Enter a course name.');

    if (editing.id) {
      await request('PUT', '/courses/' + editing.id, session, values);
    } else {
      await request('POST', '/courses/', session, values);
    }

    show('tutor', editing.id ? 'Course updated.' : 'Course created.');

    setEditing(null);
    courses.reload();
  }

  async function remove(id) {
    await request('DELETE', '/courses/' + id, session);

    setDeleting(null);
    courses.reload();

    show('tutor', 'Course deleted.');
  }

  if (editing) {
    return <CourseForm course={editing} close={() => edit(null)}
      save={values => run(() => save(values))} />;
  }

  return (
    <section>
      <div className="bar">
        <h1>My courses</h1>

        <button onClick={() => edit({})}>Add course</button>
      </div>

      <p className="hint">
        Manage your courses and check who has booked a place.
      </p>

      {!courses.data ? <Loading result={courses} /> : courses.data.length === 0 ? (
        <div className="empty">
          <h3>No courses created yet</h3>

          <p>Use Add course to publish your first class.</p>
        </div>
      ) : courses.data.map(course => (
        <article className="panel" key={course.id}>
          <div className="bar">
            <h3>{course.name}</h3>

            <strong className="price">{price(course.price)}</strong>
          </div>

          <p>Capacity · {course.capacity}</p>

          <div className="actions">
            <button aria-expanded={rosterId === course.id} onClick={() => {
              setRosterId(rosterId === course.id ? null : course.id);
              setDeleting(null);
            }}>
              {rosterId === course.id ? 'Hide class list' : 'Class list'}
            </button>

            <button className="outline" onClick={() => edit(course)}>
              Edit
            </button>

            <button className="link remove" onClick={() => {
              setDeleting(course.id);
              setRosterId(null);
            }}>Delete</button>
          </div>

          {rosterId === course.id && <ClassList id={course.id} session={session} />}

          {deleting === course.id && (
            <div className="confirm">
              <p>Delete “{course.name}”? This cannot be undone.</p>

              <div className="actions">
                <button className="danger" onClick={() => run(() => remove(course.id))}>
                  Confirm deletion
                </button>

                <button className="outline" onClick={() => {
                  setDeleting(null);
                  show('tutor');
                }}>Keep course</button>
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}