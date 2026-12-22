import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import App from './app';

test('shows the CourseReady homepage before courses are listed', () => {
  render(<App />);

  expect(screen.getByText('CourseReady')).toBeInTheDocument();
  expect(screen.getByText('Available courses')).toBeInTheDocument();
  expect(screen.getByText('No courses listed')).toBeInTheDocument();
});