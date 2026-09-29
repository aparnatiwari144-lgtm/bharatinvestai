import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';

const team = [
  {
    name: 'Team OSEN',
    role: 'Code Odyssey 2026',
    desc: 'Building BharatInvest AI — an intelligent stock analysis platform for the Indian market.',
  },
];

export default function About() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
          About
        </h1>
        <p className="mt-1 text-text-secondary">
          The team and vision behind BharatInvest AI
        </p>
      </div>

      {/* Mission */}
      <Card className="border-brand-red/20">
        <Badge variant="brand" className="mb-3">Mission</Badge>
        <h2 className="font-heading text-xl font-bold uppercase text-white">
          Democratize Stock Analysis
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
          BharatInvest AI makes institutional-grade market intelligence accessible to every
          Indian retail investor. Our &ldquo;Why It Moved&rdquo; engine explains stock
          movements in plain language — backed by real-time signals from market, sector,
          and company data.
        </p>
      </Card>

      {/* Tech Stack */}
      <Card>
        <h3 className="font-heading text-lg font-bold uppercase text-white">Tech Stack</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {['React.js', 'Tailwind CSS', 'Recharts', 'Axios', 'Node.js', 'Express', 'Yahoo Finance API'].map(
            (tech) => (
              <Badge key={tech} variant="default" className="text-xs">
                {tech}
              </Badge>
            )
          )}
        </div>
      </Card>

      {/* Team */}
      <section>
        <h2 className="mb-4 font-heading text-lg font-semibold uppercase tracking-wider text-text-secondary">
          Team
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {team.map((member) => (
            <Card key={member.name} hover>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-red/10 font-heading text-lg font-bold text-brand-red">
                  {member.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold text-white">{member.name}</p>
                  <p className="text-xs text-brand-red">{member.role}</p>
                  <p className="mt-1 text-xs text-text-muted">{member.desc}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer credit */}
      <p className="text-center text-xs text-text-muted">
        Built with ❤️ for Code Odyssey 2026
      </p>
    </div>
  );
}
