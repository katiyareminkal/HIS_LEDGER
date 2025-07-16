import React, { useEffect, useState } from 'react'
// import "./Login.css"
import InputField from '../InputField';
import TextCarousel from "./textCarousal";
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { auth } from '../../Firebase/firebase';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';


export const LoginPage = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [showResetModal, setShowResetModal] = useState(false);
    const [resetEmail, setResetEmail] = useState('');
    const navigate = useNavigate();
    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
            // if (user) {
            //   navigate('/');
            // }
        });

        return () => unsubscribe();
    }, [navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            if (user) {
                console.log('User logged in successfully!');
                navigate('/');
            }
        } catch (err) {
            console.error('Login failed:', err.message);
            setError('Invalid email or password. Please try again.');
        }
    };

    // Handle password reset request
    const handlePasswordReset = async () => {
        try {
            await sendPasswordResetEmail(auth, resetEmail);
            alert('Password reset link sent! Check your inbox.');
            setShowResetModal(false); // Close modal
        } catch (err) {
            console.error('Error sending password reset email:', err.message);
            alert('Error sending reset email. Please try again.');
        }
    };
    return (
        <>
            <div className="flex h-screen w-screen ">
                {/* Left Part */}
                <div className="w-[60vw] h-full bg-gray-500 p-5 flex flex-col justify-between text-white">
                    {/* Logo and Heading */}
                    <div className="flex gap-6 items-center">
                        <img
                            src="/images/AcctAbility_transparent.png"
                            alt="AcctAbility Logo"
                            className="w-[16vw] h-auto"
                        />
                        <div className="flex flex-col justify-center">
                            <h1 className="text-4xl font-bold">AcctAbility</h1>
                            <span className="text-yellow-300 text-2xl font-medium">
                                Automate the Boring.
                            </span>
                            <span className="text-yellow-300 text-2xl font-medium">
                                Amplify the Smart.
                            </span>
                        </div>
                    </div>

                    {/* Tagline */}
                    <div className="mt-10 ml-20">
                        <div className="text-white text-3xl font-semibold">
                            Make your compliances fantastic!
                        </div>
                        <TextCarousel />
                    </div>
                </div>

                {/* Right Part */}
                <div className="w-[40vw] h-full bg-gray-100 flex items-center justify-center p-6">
                    <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-6">
                        <div className="text-center">
                            <h2 className="text-2xl font-bold mb-3">Log in</h2>
                            <div className="h-1 w-16 bg-[#005899] mx-auto mb-6 rounded-full" />
                        </div>

                        <form onSubmit={handleLogin} className="flex flex-col gap-4">
                            <InputField
                                type="email"
                                placeholder="Email address"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-4 py-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />

                            <InputField
                                type="password"
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />


                            {error && <p className="text-red-600 text-sm">{error}</p>}
                            <a
                                href="#"
                                className="text-right text-sm text-blue-600 hover:underline"
                                onClick={() => setShowResetModal(true)}
                            >
                                Forgot password?
                            </a>
                            <button
                                type="submit"
                                className="bg-black hover:bg-gray-500 text-white font-semibold py-2 rounded-lg"
                            >
                                Log In
                            </button>
                        </form>

                        <p className="text-center text-sm mt-4 text-gray-600">
                            Don&apos;t have an account? <span className="text-black font-semibold">Contact ADMIN</span>
                        </p>

                        <p className="text-center text-xs mt-2 text-gray-500">
                            By clicking Log In, you agree to our{" "}
                            <Link to="/license" className="text-yellow-500 hover:underline">
                                License Agreement
                            </Link>
                            .
                        </p>

                        <p className="text-center text-xs mt-6 text-gray-400">
                            &copy; 2025 AcctAbility Outsourcing Private Limited. All rights reserved.
                        </p>

                        <p className="text-center text-[10px] text-gray-500 mt-1">
                            Your data is protected and secured under our privacy policy. We value your privacy and ensure your information is handled with utmost care.
                        </p>
                    </div>
                </div>

                {/* Password Reset Modal */}
                {showResetModal && (
                    <div className="fixed top-0 left-0 w-full h-full bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white w-[35vw] p-6 rounded-lg shadow-md flex flex-col items-center gap-4">
                            <h2 className="text-2xl font-bold text-gray-800">Reset Your Password</h2>
                            <input
                                type="email"
                                placeholder="Enter your email address"
                                value={resetEmail}
                                onChange={(e) => setResetEmail(e.target.value)}
                                className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                            />
                            <div className="flex gap-4">
                                <button
                                    onClick={handlePasswordReset}
                                    className="px-4 py-2 bg-[#005899] text-white rounded hover:bg-[#026db9]"
                                >
                                    Send Reset Link
                                </button>
                                <button
                                    onClick={() => setShowResetModal(false)}
                                    className="px-4 py-2 border border-gray-400 rounded hover:bg-gray-100"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );

}
