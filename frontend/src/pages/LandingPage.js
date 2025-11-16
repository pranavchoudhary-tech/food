import React, { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../App';
import { Button } from '../components/ui/button';
import { Heart, Truck, Users, TrendingUp } from 'lucide-react';

const LandingPage = () => {
  const { user, loading } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (user && !loading) {
      if (!user.role) {
        navigate('/select-role');
      } else {
        navigate(`/${user.role}`);
      }
    }
  }, [user, loading, navigate]);

  const handleLogin = () => {
    const redirectUrl = `${window.location.origin}/select-role`;
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-orange-50">
        <div className="text-xl font-medium">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-orange-50">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-lg bg-white/80 border-b border-green-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Heart className="w-8 h-8 text-green-600 fill-green-600" />
            <span className="text-2xl font-bold text-green-700">FoodMatch</span>
          </div>
          <Button 
            onClick={handleLogin}
            data-testid="landing-login-btn"
            className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-6 py-2.5 rounded-full font-medium shadow-lg shadow-green-600/30 transition-all duration-300 hover:scale-105"
          >
            Get Started
          </Button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 bg-gradient-to-r from-green-700 via-green-600 to-orange-600 bg-clip-text text-transparent leading-tight">
            From Surplus to Service
          </h1>
          <p className="text-xl sm:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto leading-relaxed">
            Smart AI-powered platform connecting food donors with NGOs and shelters.
            Save food, serve communities, make an impact.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button 
              onClick={handleLogin}
              data-testid="hero-get-started-btn"
              size="lg"
              className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-8 py-6 text-lg rounded-full font-medium shadow-xl shadow-green-600/40 transition-all duration-300 hover:scale-105"
            >
              Start Saving Food
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-6 bg-white/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-16 text-gray-800">
            How FoodMatch Works
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="group p-8 rounded-3xl bg-gradient-to-br from-green-50 to-green-100 hover:shadow-2xl hover:shadow-green-600/20 transition-all duration-500 hover:scale-105">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-600 to-green-700 flex items-center justify-center mb-6 group-hover:rotate-6 transition-transform duration-300">
                <Heart className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-gray-800">Donate Surplus</h3>
              <p className="text-gray-600 leading-relaxed">
                Restaurants, weddings, and supermarkets can list excess food with photos and details.
              </p>
            </div>

            <div className="group p-8 rounded-3xl bg-gradient-to-br from-orange-50 to-orange-100 hover:shadow-2xl hover:shadow-orange-600/20 transition-all duration-500 hover:scale-105">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-600 to-orange-700 flex items-center justify-center mb-6 group-hover:rotate-6 transition-transform duration-300">
                <TrendingUp className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-gray-800">AI Predictions</h3>
              <p className="text-gray-600 leading-relaxed">
                Our AI predicts quantity, spoilage windows, and matches food to nearest NGOs instantly.
              </p>
            </div>

            <div className="group p-8 rounded-3xl bg-gradient-to-br from-green-50 to-green-100 hover:shadow-2xl hover:shadow-green-600/20 transition-all duration-500 hover:scale-105">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-600 to-green-700 flex items-center justify-center mb-6 group-hover:rotate-6 transition-transform duration-300">
                <Truck className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-3 text-gray-800">Fast Delivery</h3>
              <p className="text-gray-600 leading-relaxed">
                Volunteer drivers receive assignments and navigate to deliver food efficiently.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-3xl p-12 text-white shadow-2xl">
            <h2 className="text-3xl sm:text-4xl font-bold text-center mb-12">
              Making a Difference Together
            </h2>
            <div className="grid sm:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="text-5xl font-bold mb-2">1000+</div>
                <div className="text-green-100 text-lg">Meals Saved</div>
              </div>
              <div className="text-center">
                <div className="text-5xl font-bold mb-2">50+</div>
                <div className="text-green-100 text-lg">NGOs Connected</div>
              </div>
              <div className="text-center">
                <div className="text-5xl font-bold mb-2">100+</div>
                <div className="text-green-100 text-lg">Active Donors</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl font-bold mb-6 text-gray-800">
            Ready to Save Food?
          </h2>
          <p className="text-xl text-gray-600 mb-8">
            Join FoodMatch today and be part of the solution to food wastage.
          </p>
          <Button 
            onClick={handleLogin}
            data-testid="cta-join-btn"
            size="lg"
            className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-8 py-6 text-lg rounded-full font-medium shadow-xl shadow-green-600/40 transition-all duration-300 hover:scale-105"
          >
            Join Now
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-green-100 bg-white/50">
        <div className="max-w-6xl mx-auto text-center text-gray-600">
          <p>&copy; 2025 FoodMatch. Connecting surplus to need. 🍛➡️❤️</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;