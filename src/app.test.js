//frontend automated tests
//adapted testing structure from CRUD App App.test.js
//jest-dom import from setupTests.js
//testing approach based on Week 6 Testing Part I, slides 4-8
//form interaction examples from @testing-library README.md
//test scenarios based on CourseReady backend tests

import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import App from './app';

//mock the network, so these tests never touch a real account
jest.mock('axios', () => jest.fn());

const course = {
  id: 8, tutor_id: 3, name: 'Short story writing', description: 'Bring a notebook.',
  price: '25.00', capacity: 1, payment_mode: 'both'
};

const booking = {
  id: 21, course_id: 8, course_name: course.name, price_at_booking: '25.00',
  status: 'confirmed'
};

let replies;

const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const problem = (status, detail) => ({ response: { status, data: { detail } } });

beforeEach(() => {
  replies = {
    'GET /courses/': [course],
    'GET /courses/8': course,
    'GET /courses/8/availability': {
      capacity: 1,
      confirmed: 0,
      available: 1,
      waitlisted: 0
    },
    'POST /login': { access_token: 'test-token', expires_in: 3600 },
    'GET /users/me': { id: 2, name: 'Sam', role: 'student' },
    'GET /bookings/mine': [],
    'GET /admin/summary': problem(403, 'Access denied'),
    'GET /interests/mine': [],
    'GET /courses/8/interest': { count: 0 },
    'GET /courses/mine': [course],
    'POST /logout': { message: 'Logged out' }
  };

  axios.mockImplementation(async ({ method, url }) => {
    const key = method + ' ' + new URL(url).pathname;

    if (!(key in replies)) throw new Error('Unexpected request ' + key);

    const reply = replies[key];

    if (reply.response) throw reply;

    return { data: reply };
  });
});

async function login(role = 'student') {
  if (role === 'tutor') replies['GET /users/me'] = { id: 3, name: 'June', role };

  render(<App />);

  await screen.findByText(course.name);

  click('Log in');
  fill('Email', 'example@college.ie');
  fill('Password', 'example-password');
  click('Sign in');

  await screen.findByRole('button', { name: 'Log out' });
}

test('shows the homepage when the backend returns no courses', async () => {
  replies['GET /courses/'] = [];

  render(<App />);

  expect(screen.getByText('CourseReady')).toBeInTheDocument();
  expect(screen.getByText('Available courses')).toBeInTheDocument();
  expect(await screen.findByText('No courses listed yet')).toBeInTheDocument();
});

test('searches by name, distinguishes no matches and restores the list', async () => {
  replies['GET /search/Art%20class'] = [];

  render(<App />);

  await screen.findByText(course.name);

  fill('Search courses', 'Art class');
  click('Search');

  expect(await screen.findByText('No matching courses')).toBeInTheDocument();

  click('Clear search');

  expect(await screen.findByText(course.name)).toBeInTheDocument();
});

test('a failed request has a working retry button', async () => {
  replies['GET /courses/'] = problem(503, 'Try again later');

  render(<App />);

  expect(await screen.findByRole('alert')).toHaveTextContent('Try again later');

  replies['GET /courses/'] = [course];

  click('Try again');

  expect(await screen.findByText(course.name)).toBeInTheDocument();
});

test('registers a tutor with the fields in the backend schema', async () => {
  replies['POST /register'] = { id: 3, role: 'tutor' };

  render(<App />);

  click('Register');
  fill('Name', 'June');
  fill('Email', 'june@college.ie');
  fill('Password', 'example-password');
  fill('Account type', 'tutor');
  click('Create account');

  await screen.findByRole('button', { name: 'Sign in' });

  expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    method: 'POST', url: expect.stringMatching(/\/register$/),
    data: { name: 'June', email: 'june@college.ie', password: 'example-password', role: 'tutor' }
  }));
});

test('rejects invalid login and keeps private sections hidden', async () => {
  replies['POST /login'] = problem(401, 'Incorrect email or password');

  render(<App />);

  click('Log in');
  fill('Email', 'example@college.ie');
  fill('Password', 'wrong');
  click('Sign in');

  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
});

test('students get a bearer session, cannot see course editing and can log out', async () => {
  await login();

  await screen.findByText(course.name);

  expect(button('My bookings')).toBeInTheDocument();
  expect(screen.queryByText('My courses')).not.toBeInTheDocument();

  expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    url: expect.stringMatching(/\/users\/me$/),
    headers: { Authorization: 'Bearer test-token' }
  }));

  click('Log out');

  await screen.findByRole('button', { name: 'Log in' });

  expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
});

test('an expired session removes the private view', async () => {
  await login();

  replies['GET /bookings/mine'] = problem(401, 'Please log in');

  click('My bookings');

  await screen.findByRole('button', { name: 'Sign in' });

  expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
});

test.each([
  [1, 'Book a place', false, 'confirmed', 'Confirmed'],
  [0, 'Join waiting list', true, 'waitlisted', 'Waitlisted']
])('booking with %i places left sends the correct waiting list choice',
  async (available, action, wait, status, label) => {
    await login();

    replies['GET /courses/8/availability'].available = available;
    replies['POST /bookings/'] = { ...booking, status };

    fireEvent.click(await screen.findByRole('button', { name: 'View details' }));

    const submit = await screen.findByRole('button', { name: action });

    replies['GET /bookings/mine'] = [{ ...booking, status }];

    fireEvent.click(submit);

    await screen.findByText(label);

    expect(axios).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST', data: { course_id: 8, join_waitlist: wait }
    }));
  });

test('a student can cancel a booking after confirmation', async () => {
  replies['GET /bookings/mine'] = [booking];
  replies['DELETE /bookings/21'] = { message: 'Booking cancelled' };

  await login();

  click('My bookings');

  fireEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));

  replies['GET /bookings/mine'] = [];

  click('Confirm cancellation');

  expect(await screen.findByText('No active bookings')).toBeInTheDocument();
});

test('the tutor creates a course with numeric capacity and its payment mode', async () => {
  replies['POST /courses/'] = course;

  await login('tutor');

  click('My courses');

  await screen.findByText(course.name);

  click('Add course');
  fill('Course name', 'Watercolour');
  fill('Price (€)', '20.50');
  fill('Capacity', '12');
  fill('Payment method', 'cash');
  click('Create course');

  await waitFor(() => expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    method: 'POST', url: expect.stringMatching(/\/courses\/$/),
    data: expect.objectContaining({ name: 'Watercolour', capacity: 12, payment_mode: 'cash' })
  })));

  await screen.findByText('Course created.');
});

test('a tutor can edit a course and see why deletion was refused', async () => {
  replies['PUT /courses/8'] = { ...course, capacity: 2 };
  replies['DELETE /courses/8'] = problem(409, 'Cannot delete a course with bookings');

  await login('tutor');

  click('My courses');

  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));

  fill('Capacity', '2');
  click('Save changes');

  await screen.findByText('Course updated.');

  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

  click('Confirm deletion');

  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot delete a course with bookings');
});

test('the course owner can see confirmed and waiting students', async () => {
  replies['GET /courses/8/bookings'] = [
    { id: 1, student_name: 'Evan', status: 'confirmed' },
    { id: 2, student_name: 'Jo', status: 'waitlisted' }
  ];

  await login('tutor');

  click('My courses');

  fireEvent.click(await screen.findByRole('button', { name: 'Class list' }));

  expect(await screen.findByText('Evan')).toBeInTheDocument();
  expect(screen.getByText('Jo')).toBeInTheDocument();
});

test('a concurrent booking never puts a student on the waiting list without consent', async () => {
  await login();

  fireEvent.click(await screen.findByRole('button', { name: 'View details' }));

  const book = await screen.findByRole('button', { name: 'Book a place' });

  replies['GET /courses/8/availability'].available = 0;
  replies['POST /bookings/'] = problem(409, 'Course full. You can join the waiting list');

  fireEvent.click(book);

  expect(await screen.findByRole('alert')).toHaveTextContent('Course full');

  await screen.findByRole('button', { name: 'Join waiting list' });

  const requests = axios.mock.calls.filter(([config]) => config.url.endsWith('/bookings/'));

  expect(requests).toHaveLength(1);
  expect(requests[0][0].data.join_waitlist).toBe(false);
});

test('registration shows a validation message without displaying the submitted password', async () => {
  replies['POST /register'] = problem(422, [
    { loc: ['body', 'email'], msg: 'Use a valid email address' }
  ]);

  render(<App />);

  click('Register');
  fill('Name', 'Sam');
  fill('Email', 'sam@college.ie');
  fill('Password', 'example-password');
  click('Create account');

  const alert = await screen.findByRole('alert');

  expect(alert).toHaveTextContent('email: Use a valid email address');
  expect(alert).not.toHaveTextContent('example-password');
});

test('students with an existing booking cannot book a second time', async () => {
  await login();

  replies['GET /bookings/mine'] = [booking];

  fireEvent.click(await screen.findByRole('button', { name: 'View details' }));

  await screen.findByText('You have a place.');

  expect(screen.queryByText('Book a place')).not.toBeInTheDocument();
});

test('if logout fails, private pages still close and the user is warned', async () => {
  await login();

  replies['POST /logout'] = problem(503, 'Unavailable');

  click('Log out');

  expect(await screen.findByRole('alert')).toHaveTextContent('Signed out on this device');
  expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
});

//sample booking record for payment and history tests
const record = {
  booking_id: 21,
  course_id: 8,
  course_name: course.name,
  price_at_booking: '25.00',
  status: 'confirmed',
  payment_mode: 'both',
  payment_status: 'unpaid'
};

//test registering and removing course interest
test('a student can register interest and remove it from My bookings', async () => {
  replies['POST /courses/8/interest'] = {};
  replies['DELETE /courses/8/interest'] = {};

  await login();

  await screen.findByText('View details');
  click('View details');

  await screen.findByText('Register interest');

  replies['GET /interests/mine'] = [
    { course_id: 8, course_name: course.name }
  ];

  click('Register interest');

  await screen.findByText('Interest registered.');

  click('My bookings');

  await screen.findByText('Remove interest');

  replies['GET /interests/mine'] = [];

  click('Remove interest');

  await screen.findByText('No saved interests.');
});

//test simulated online payments and receipt downloads
test('online simulation submits only the method and displays the protected receipt', async () => {
  replies['GET /bookings/history'] = [record];
  replies['POST /bookings/21/pay'] = {};

  replies['GET /bookings/21/receipt'] = {
    reference: 'CR-000021',
    amount: '25.00',
    simulated: true,
    paid_at: 1700000000,
    course_name: course.name,
    payment_status: 'paid'
  };

  replies['GET /bookings/21/receipt.txt'] = 'Receipt #21';

  await login();

  click('History & payments');

  await screen.findByText('Simulate online payment');

  click('Simulate online payment');

  expect(axios).not.toHaveBeenCalledWith(
    expect.objectContaining({
      url: expect.stringMatching(/\/pay$/)
    })
  );

  replies['GET /bookings/history'] = [
    { ...record, payment_status: 'paid', method: 'online' }
  ];

  click('Confirm simulation');

  await screen.findByText('View receipt');

  expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    method: 'POST',
    url: expect.stringMatching(/\/bookings\/21\/pay$/),
    data: { method: 'online' }
  }));

  click('View receipt');

  const link = await screen.findByText('Download receipt');

  expect(link).toHaveAttribute('download', 'CR-000021.txt');
  expect(decodeURIComponent(link.href)).toContain('Receipt #21');
  expect(link.href).not.toContain('test-token');
});

//test restrictions on online payments
test('cash-only, waiting, cancelled and free places cannot be paid online', async () => {
  replies['GET /bookings/history'] = [
    { ...record, payment_mode: 'cash' },
    { ...record, booking_id: 22, status: 'waitlisted' },
    { ...record, booking_id: 23, status: 'cancelled' },
    { ...record, booking_id: 24, payment_status: 'free', price_at_booking: '0' }
  ];

  await login();

  click('History & payments');

  await screen.findByText('Pay your tutor in person.');

  expect(screen.queryByText('Simulate online payment')).toBeNull();
  expect(screen.queryByText('Record cash')).toBeNull();
  expect(screen.queryByText('Admin')).toBeNull();
});

//test cash refunds recorded by tutors
test('tutors acknowledge returned cash for cancelled bookings', async () => {
  replies['GET /tutor/bookings'] = [
    {
      ...record,
      status: 'cancelled',
      method: 'cash',
      payment_status: 'refund_pending',
      student_name: 'Sam'
    }
  ];

  replies['POST /bookings/21/refund'] = {};

  await login('tutor');

  click('History & payments');

  await screen.findByText('Record cash refund');

  click('Record cash refund');

  replies['GET /tutor/bookings'] = [];

  click('I returned the cash');

  await screen.findByText('Cash refund recorded.');
});

//test admin access and outstanding refunds
test('the server authorises read-only reports and the refunds list', async () => {
  replies['GET /admin/summary'] = {
    pending_cash_refunds: 1
  };

  replies['GET /admin/refunds'] = [
    { ...record, tutor_id: 3 }
  ];

  await login();

  await screen.findByText('Admin');

  click('Admin');

  await screen.findByText(/Tutor #3/);

  expect(screen.queryByText('Record cash refund')).toBeNull();
});

//test pagination of booking history
test('history loads the next ten bookings only on request', async () => {
  replies['GET /bookings/history'] = Array.from({ length: 11 }, (_, i) => ({
    ...record,
    booking_id: i + 1,
    course_name: 'Course ' + (i + 1)
  }));

  await login();

  click('History & payments');

  await screen.findByText('Course 10');

  expect(screen.queryByText('Course 11')).toBeNull();

  replies['GET /bookings/history'] = replies['GET /bookings/history'].slice(10);

  click('Next');

  await screen.findByText('Course 11');

  expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    url: expect.stringContaining('/bookings/history?skip=10&limit=11')
  }));

  expect(button('Next')).toBeDisabled();
});

//test handling of simultaneous payment attempts
test('a concurrent payment refreshes history without recording cash twice', async () => {
  replies['GET /tutor/bookings'] = [
    { ...record, student_name: 'Sam' }
  ];

  replies['POST /bookings/21/pay'] = problem(409, 'Payment already recorded');

  await login('tutor');

  click('History & payments');

  await screen.findByText('Record cash');

  click('Record cash');

  replies['GET /tutor/bookings'] = [
    { ...record, payment_status: 'paid', method: 'online' }
  ];

  click('I received the cash');

  await screen.findByText('Payment already recorded');

  await screen.findByText('View receipt');

  expect(screen.queryByText('Record cash')).toBeNull();

  expect(axios).toHaveBeenCalledWith(expect.objectContaining({
    method: 'POST',
    data: { method: 'cash' }
  }));
});