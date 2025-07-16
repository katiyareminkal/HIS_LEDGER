import React, { useState } from 'react';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { useNavigate, Link } from 'react-router-dom';
import { auth, db } from '../../Firebase/firebase';

const roles = ['Accountant', 'Admin', 'Data Mapper', 'Receptionist'];

const SignupPage = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    contact: '',
    role: roles[0],
  });

  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };


  const handleSubmit = async (e) => {
    
    e.preventDefault();
    const { email, password, name, contact, role } = formData;

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        alert('No authenticated user found.');
        return;
      }

      const creatorRef = doc(db, 'users', currentUser.uid);
      const creatorSnap = await getDoc(creatorRef);

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const userId = userCredential.user.uid;

      await setDoc(doc(db, 'users', userId), {
        email,
        name,
        contact,
        role,
        status: 'Active',
        createdAt: new Date(),
        createdBy: currentUser.uid,
      });

      await setDoc(doc(db, 'users', userId, 'profile', 'default'), {
        bio: '',
        imageUrl: '',
        phone: contact,
        createdAt: new Date(),
      });

      alert('User created successfully!');
      navigate('/');
    } catch (error) {
      console.error('Error signing up:', error.message);
      alert('Signup failed');
    }
  };

  return (
    <div className="flex items-center justify-center w-full min-h-screen bg-gray-100 px-4">
      <div className="w-full max-w-md bg-white p-6 rounded-xl shadow-lg">
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-2">Sign Up</h2>
        <div className="w-16 h-1 bg-blue-700 mb-4 mx-auto  rounded" />
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            placeholder="Email address"
            value={formData.email}
            onChange={handleChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          />
          <input
            name="name"
            placeholder="Name"
            value={formData.name}
            onChange={handleChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          />
          <input
            name="contact"
            placeholder="Contact"
            value={formData.contact}
            onChange={handleChange}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          />
          <select
            name="role"
            value={formData.role}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
          >
            {roles.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
          <button
            type="submit"
            className="w-full bg-black text-white font-semibold py-2 rounded-lg hover:bg-gray-500 transition duration-200"
          >
            Sign Up
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/Login" className="text-blue-700 font-semibold hover:underline">
            Log In
          </Link>
        </p>

        <p className="text-center text-xs text-gray-500 mt-3">
          By clicking Sign Up, you agree to our{' '}
          <Link to="/license" className="text-blue-700 font-semibold hover:underline">
            License Agreement
          </Link>.
        </p>

        <p className="text-center text-xs text-gray-400 mt-6">
          © 2025 AcctAbility Outsourcing Private Limited. All rights reserved.
        </p>

        <p className="text-center text-xs text-gray-400 mt-2">
          Your data is protected under our privacy policy.
        </p>
      </div>
    </div>
  );
};

export default SignupPage;
