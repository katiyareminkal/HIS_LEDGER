import React, { useState } from 'react';
import { MapPin, Phone, Mail, Send, Building2 } from 'lucide-react';

const ContactUs = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Submitted:', formData);
    alert('Message submitted successfully!');
    setFormData({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Contact Support</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Reach our team for onboarding help, custom report requests, or calculation questions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 max-w-5xl">
        {/* Form Card */}
        <div className="brand-card p-7 lg:col-span-3">
          <h2 className="text-base font-bold text-slate-900 mb-5">Send a message</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Name</label>
                <input
                  type="text"
                  name="name"
                  placeholder="Full name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="brand-input w-full py-2.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Email</label>
                <input
                  type="email"
                  name="email"
                  placeholder="you@company.com"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="brand-input w-full py-2.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
              <input
                type="text"
                name="subject"
                placeholder="How can we help?"
                required
                value={formData.subject}
                onChange={handleChange}
                className="brand-input w-full py-2.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
              <textarea
                name="message"
                placeholder="Write your message here..."
                rows="4"
                required
                value={formData.message}
                onChange={handleChange}
                className="brand-input w-full py-2.5 resize-none"
              />
            </div>

            <button
              type="submit"
              className="brand-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
            >
              <Send className="h-4 w-4" />
              Send Message
            </button>
          </form>
        </div>

        {/* Contact Details Card */}
        <div className="rounded-2xl bg-slate-900 text-white p-7 lg:col-span-2 flex flex-col justify-between shadow-lg">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
              <Building2 className="h-3.5 w-3.5" />
              askmesolutions.com
            </div>
            <h3 className="text-lg font-bold tracking-tight mb-2">Get in touch</h3>
            <p className="text-sm text-slate-400 leading-relaxed mb-8">
              We typically respond within one business day for platform and reconciliation queries.
            </p>

            <div className="space-y-5 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-indigo-400 mt-1 flex-shrink-0" />
                <span className="text-slate-300 leading-relaxed">
                  D-9, Ground Floor, Sector-3, Gautam Buddha Nagar, Noida, Uttar Pradesh - 201301.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-indigo-400 flex-shrink-0" />
                <span className="text-slate-200 font-medium">+91 9111900007</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-indigo-400 flex-shrink-0" />
                <span className="text-slate-200 font-medium">contact@askmesolutions.com</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-800 text-xs text-slate-500">
            RefCalc • Referral Revenue Calculation Platform
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactUs;
