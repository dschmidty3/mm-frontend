// mm/src/steps/detailsStep.js
import React from 'react';
import { useWorkflow } from '../store/workflowContext';

const AGE_OPTIONS = [
  'Children (0-12)',
  'Young Adult (13-17)',
  'New Adult (18-25)',
  'Adult (26-64)',
  'Senior (65+)',
  'All Ages',
];

const DEMO_OPTIONS = [
  'Men',
  'Women',
  'Non-binary/Gender diverse',
  'Parents',
  'Students',
  'Professionals',
  'Retirees',
  'Book club members',
  'Genre enthusiasts',
  'First-time readers',
  'Avid readers',
];

const CHANNELS = [
  'Amazon KDP',
  'IngramSpark',
  'Apple Books',
  'Barnes & Noble',
  'Kobo',
  'Draft2Digital',
  'Independent Bookstores',
  'Direct Sales',
];

const EXPERIENCE = [
  'First time author',
  'Published 1 - 3 books',
  'Established author (4+ books)',
  'Professional writer',
];

const Pill = ({ selected, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={[
      'px-3 py-1 rounded-full border text-sm',
      selected ? 'border-blue-600 text-blue-700 bg-blue-50' : 'border-slate-200 text-slate-700 bg-white',
    ].join(' ')}
  >
    {children}
  </button>
);

const Section = ({ title, children }) => (
  <div className="border rounded-xl p-6 bg-white">
    <h2 className="text-2xl font-semibold text-slate-900">{title}</h2>
    <div className="mt-6">{children}</div>
  </div>
);

const Label = ({ children, required }) => (
  <label className="block text-sm font-medium text-slate-700">
    {children} {required ? <span className="text-red-500">*</span> : null}
  </label>
);

const Input = (props) => (
  <input {...props} className={['mt-2 w-full border rounded-md px-3 py-2', props.className || ''].join(' ')} />
);

const Select = (props) => (
  <select {...props} className={['mt-2 w-full border rounded-md px-3 py-2', props.className || ''].join(' ')} />
);

const Textarea = (props) => (
  <textarea
    {...props}
    className={['mt-2 w-full border rounded-md px-3 py-2', props.className || ''].join(' ')}
  />
);

const DetailsStep = () => {
  const { details, setDetails } = useWorkflow();

  const toggleFromArray = (key, value) => {
    const current = details[key] || [];
    const exists = current.includes(value);
    const next = exists ? current.filter((v) => v !== value) : [...current, value];
    setDetails({ ...details, [key]: next });
  };

  const toggleChannel = (channel) => toggleFromArray('distributionChannels', channel);
  const toggleDemo = (demo) => toggleFromArray('demographics', demo);

  return (
    <div className="space-y-6">
      {/* Author Information */}
      <Section title="Author Information">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <Label>Prefix</Label>
            <Input
              placeholder="Dr., Mr., Ms."
              value={details.prefix}
              onChange={(e) => setDetails({ ...details, prefix: e.target.value })}
            />
          </div>

          <div>
            <Label required>First Name</Label>
            <Input
              placeholder="First name"
              value={details.firstName}
              onChange={(e) => setDetails({ ...details, firstName: e.target.value })}
            />
          </div>

          <div>
            <Label>Middle Name</Label>
            <Input
              placeholder="Middle name"
              value={details.middleName}
              onChange={(e) => setDetails({ ...details, middleName: e.target.value })}
            />
          </div>

          <div>
            <Label required>Last Name</Label>
            <Input
              placeholder="Last name"
              value={details.lastName}
              onChange={(e) => setDetails({ ...details, lastName: e.target.value })}
            />
          </div>

          <div>
            <Label>Suffix</Label>
            <Input
              placeholder="Jr., Sr., III"
              value={details.suffix}
              onChange={(e) => setDetails({ ...details, suffix: e.target.value })}
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div>
            <Label>Contributors (Optional)</Label>
          </div>
          <button type="button" className="px-4 py-2 border rounded-md text-sm">
            + Add Contributor
          </button>
        </div>
      </Section>

      {/* Book Information */}
      <Section title="Book Information">
        <div>
          <Label>Subtitle (Optional)</Label>
          <Input
            placeholder="Enter subtitle"
            value={details.subtitle}
            onChange={(e) => setDetails({ ...details, subtitle: e.target.value })}
          />
        </div>

        <div className="mt-6">
          <Label>Book Description</Label>
          <Textarea
            rows={5}
            placeholder="Provide a compelling description of your book (minimum 20 characters)"
            value={details.description}
            onChange={(e) => setDetails({ ...details, description: e.target.value })}
          />
        </div>

        <div className="mt-6">
          <Label>Primary Language</Label>
          <Select
            value={details.primaryLanguage}
            onChange={(e) => setDetails({ ...details, primaryLanguage: e.target.value })}
          >
            <option>English</option>
            <option>Spanish</option>
            <option>French</option>
            <option>German</option>
            <option>Italian</option>
          </Select>
        </div>
      </Section>

      {/* Target Audience */}
      <Section title="Target Audience">
        <div>
          <Label required>Age Range</Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {AGE_OPTIONS.map((opt) => (
              <Pill
                key={opt}
                selected={details.ageRange === opt}
                onClick={() => setDetails({ ...details, ageRange: opt })}
              >
                {opt}
              </Pill>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Label required>Demographics</Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO_OPTIONS.map((opt) => (
              <Pill key={opt} selected={details.demographics.includes(opt)} onClick={() => toggleDemo(opt)}>
                {opt}
              </Pill>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Label>Market Positioning</Label>
          <Textarea
            rows={4}
            placeholder="How do you want to position your book in the market?"
            value={details.marketPositioning}
            onChange={(e) => setDetails({ ...details, marketPositioning: e.target.value })}
          />
        </div>
      </Section>

      {/* Publishing Goals */}
      <Section title="Publishing Goals">
        <div>
          <Label required>Distribution Channels</Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <Pill key={c} selected={details.distributionChannels.includes(c)} onClick={() => toggleChannel(c)}>
                {c}
              </Pill>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Label>Publishing Timeline</Label>
          <Input
            placeholder="e.g., Within 3 months, By end of year"
            value={details.publishingTimeline}
            onChange={(e) => setDetails({ ...details, publishingTimeline: e.target.value })}
          />
        </div>

        <div className="mt-6">
          <Label>Author Experience Level</Label>
          <Select
            value={details.authorExperienceLevel}
            onChange={(e) => setDetails({ ...details, authorExperienceLevel: e.target.value })}
          >
            <option value="">Select your experience level</option>
            {EXPERIENCE.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Select>
        </div>
      </Section>

      {/* Additional Information */}
      <Section title="Additional Information (Optional)">
        <div>
          <Label>Series Information</Label>
          <Textarea
            rows={4}
            placeholder="Is this part of a series? Provide details about the series..."
            value={details.seriesInformation}
            onChange={(e) => setDetails({ ...details, seriesInformation: e.target.value })}
          />
        </div>

        <div className="mt-6">
          <Label>Branding Preferences</Label>
          <Textarea
            rows={4}
            placeholder="Any specific branding or design preferences for your book?"
            value={details.brandingPreferences}
            onChange={(e) => setDetails({ ...details, brandingPreferences: e.target.value })}
          />
        </div>

        <div className="mt-6">
          <Label>Marketing Objectives</Label>
          <Textarea
            rows={4}
            placeholder="What are your main goals for this book? (sales targets, audience building, etc.)"
            value={details.marketingObjectives}
            onChange={(e) => setDetails({ ...details, marketingObjectives: e.target.value })}
          />
        </div>
      </Section>
    </div>
  );
};

export default DetailsStep;

