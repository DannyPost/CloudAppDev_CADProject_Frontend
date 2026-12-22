import './app.css';

function App() {
  return (
    <div className="App">
      <header>CourseReady</header>

      <main>
        <div className="intro">
          <h1>Find your next course</h1>
          <p>Browse courses and book a place with a tutor.</p>
        </div>

        <section>
          <h2>Available courses</h2>

          <div className="empty">
            <h3>No courses listed yet</h3>
            <p>New courses will appear here as tutors publish them.</p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;