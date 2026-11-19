// academic year settings - routes to academic year sections
import { Link } from 'react-router-dom';

export function AcademicSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/academic" className="underline">Academic overview</Link>
      <Link to="/academic/years" className="underline">Years & terms</Link>
      <Link to="/academic/streams" className="underline">Streams</Link>
      <Link to="/academic/grades" className="underline">Grade ladder</Link>
      <Link to="/academic/calendar" className="underline">Calendar</Link>
      <Link to="/academic/event-types" className="underline">Event types</Link>
    </div>
  );
}