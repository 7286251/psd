
import React from 'react';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  children: React.ReactNode;
}

export const NeumorphicButton: React.FC<Props> = ({ variant = 'primary', children, className = '', ...props }) => {
  const baseClass = "neu-button px-6 py-3 rounded-2xl font-medium flex items-center justify-center gap-2";
  const variants = {
    primary: "text-blue-600 hover:text-blue-700",
    secondary: "text-gray-600 hover:text-gray-800",
    danger: "text-red-500 hover:text-red-600",
  };

  return (
    <button 
      className={`${baseClass} ${variants[variant]} ${className} disabled:opacity-50 disabled:cursor-not-allowed`}
      {...props}
    >
      {children}
    </button>
  );
};
