import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../App';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Heart, Users, Truck } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const RoleSelection = () => {
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const selectRole = async (role) => {
    setLoading(true);
    try {
      const response = await axios.put(
        `${API}/auth/profile`,
        { role },
        { withCredentials: true }
      );
      setUser(response.data);
      toast.success(`Welcome as a ${role}!`);
      navigate(`/${role}`);
    } catch (error) {
      console.error('Role selection failed:', error);
      toast.error('Failed to select role');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-orange-50 flex items-center justify-center p-6">
      <div className="max-w-5xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 bg-gradient-to-r from-green-700 to-orange-600 bg-clip-text text-transparent">
            Choose Your Role
          </h1>
          <p className="text-lg text-gray-600">
            Welcome, {user?.name}! Select how you&apos;d like to contribute to FoodMatch.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <Card 
            data-testid="role-donor-card"
            className="group p-8 rounded-3xl bg-gradient-to-br from-green-50 to-green-100 hover:shadow-2xl hover:shadow-green-600/30 transition-all duration-500 hover:scale-105 cursor-pointer border-2 border-transparent hover:border-green-600"
            onClick={() => !loading && selectRole('donor')}
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-green-600 to-green-700 flex items-center justify-center mb-6 mx-auto group-hover:rotate-12 transition-transform duration-300">
              <Heart className="w-10 h-10 text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-3 text-gray-800 text-center">Donor</h3>
            <p className="text-gray-600 text-center leading-relaxed mb-6">
              List surplus food from your restaurant, event, or supermarket.
            </p>
            <Button 
              data-testid="select-donor-btn"
              onClick={() => selectRole('donor')}
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-full font-medium transition-all duration-300"
            >
              Select Donor
            </Button>
          </Card>

          <Card 
            data-testid="role-receiver-card"
            className="group p-8 rounded-3xl bg-gradient-to-br from-orange-50 to-orange-100 hover:shadow-2xl hover:shadow-orange-600/30 transition-all duration-500 hover:scale-105 cursor-pointer border-2 border-transparent hover:border-orange-600"
            onClick={() => !loading && selectRole('receiver')}
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-600 to-orange-700 flex items-center justify-center mb-6 mx-auto group-hover:rotate-12 transition-transform duration-300">
              <Users className="w-10 h-10 text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-3 text-gray-800 text-center">Receiver</h3>
            <p className="text-gray-600 text-center leading-relaxed mb-6">
              Request food for your NGO, shelter, or community organization.
            </p>
            <Button 
              data-testid="select-receiver-btn"
              onClick={() => selectRole('receiver')}
              disabled={loading}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white rounded-full font-medium transition-all duration-300"
            >
              Select Receiver
            </Button>
          </Card>

          <Card 
            data-testid="role-driver-card"
            className="group p-8 rounded-3xl bg-gradient-to-br from-green-50 to-green-100 hover:shadow-2xl hover:shadow-green-600/30 transition-all duration-500 hover:scale-105 cursor-pointer border-2 border-transparent hover:border-green-600"
            onClick={() => !loading && selectRole('driver')}
          >
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-green-600 to-green-700 flex items-center justify-center mb-6 mx-auto group-hover:rotate-12 transition-transform duration-300">
              <Truck className="w-10 h-10 text-white" />
            </div>
            <h3 className="text-2xl font-bold mb-3 text-gray-800 text-center">Driver</h3>
            <p className="text-gray-600 text-center leading-relaxed mb-6">
              Volunteer to pick up and deliver food donations.
            </p>
            <Button 
              data-testid="select-driver-btn"
              onClick={() => selectRole('driver')}
              disabled={loading}
              className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-full font-medium transition-all duration-300"
            >
              Select Driver
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default RoleSelection;