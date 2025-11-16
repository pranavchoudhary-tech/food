import React, { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../App';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Heart, Plus, LogOut, MapPin, Clock, Package } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DonorDashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    quantity: '',
    food_type: '',
    address: '',
    lat: 0,
    lng: 0
  });

  useEffect(() => {
    fetchMyListings();
  }, []);

  const fetchMyListings = async () => {
    try {
      const response = await axios.get(`${API}/listings/my`, { withCredentials: true });
      setListings(response.data);
    } catch (error) {
      console.error('Failed to fetch listings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const getAIPrediction = async () => {
    if (!formData.description || !formData.food_type) {
      toast.error('Please fill description and food type first');
      return;
    }

    setPredicting(true);
    try {
      const response = await axios.post(`${API}/listings/predict`, {
        description: formData.description,
        food_type: formData.food_type,
        quantity: formData.quantity
      });
      toast.success('AI Prediction: ' + response.data.prediction);
    } catch (error) {
      toast.error('Failed to get AI prediction');
    } finally {
      setPredicting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.address) {
      // Get user location
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const updatedData = {
              ...formData,
              lat: position.coords.latitude,
              lng: position.coords.longitude
            };
            await createListing(updatedData);
          },
          () => {
            toast.error('Please enable location access or enter address manually');
          }
        );
      } else {
        toast.error('Geolocation not supported');
      }
      return;
    }

    await createListing(formData);
  };

  const createListing = async (data) => {
    try {
      await axios.post(`${API}/listings`, data, { withCredentials: true });
      toast.success('Food listing created successfully!');
      setDialogOpen(false);
      setFormData({
        title: '',
        description: '',
        quantity: '',
        food_type: '',
        address: '',
        lat: 0,
        lng: 0
      });
      fetchMyListings();
    } catch (error) {
      toast.error('Failed to create listing');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-white">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-lg bg-white/90 border-b border-green-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Heart className="w-8 h-8 text-green-600 fill-green-600" />
            <span className="text-2xl font-bold text-green-700">FoodMatch</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-700">{user?.name}</p>
              <p className="text-xs text-gray-500">Donor</p>
            </div>
            <Button
              data-testid="donor-logout-btn"
              onClick={logout}
              variant="outline"
              className="rounded-full"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 text-gray-800">Welcome back, {user?.name}!</h1>
          <p className="text-lg text-gray-600">Create and manage your food donations</p>
        </div>

        {/* Create Listing Button */}
        <div className="mb-8">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                data-testid="create-listing-btn"
                className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-6 py-6 rounded-full font-medium shadow-lg shadow-green-600/30 transition-all duration-300"
              >
                <Plus className="w-5 h-5 mr-2" />
                Create New Listing
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Food Listing</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div>
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    name="title"
                    data-testid="listing-title-input"
                    placeholder="e.g., Fresh Vegetables from Wedding"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="food_type">Food Type *</Label>
                  <Input
                    id="food_type"
                    name="food_type"
                    data-testid="listing-food-type-input"
                    placeholder="e.g., Vegetables, Rice, Bread"
                    value={formData.food_type}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description *</Label>
                  <Textarea
                    id="description"
                    name="description"
                    data-testid="listing-description-input"
                    placeholder="Describe the food items..."
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="quantity">Quantity *</Label>
                  <Input
                    id="quantity"
                    name="quantity"
                    data-testid="listing-quantity-input"
                    placeholder="e.g., 50 plates, 10 kg"
                    value={formData.quantity}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="address">Pickup Address *</Label>
                  <Input
                    id="address"
                    name="address"
                    data-testid="listing-address-input"
                    placeholder="Enter pickup location"
                    value={formData.address}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={getAIPrediction}
                    disabled={predicting}
                    data-testid="ai-predict-btn"
                    variant="outline"
                    className="flex-1"
                  >
                    {predicting ? 'Predicting...' : 'Get AI Prediction'}
                  </Button>
                  <Button
                    type="submit"
                    data-testid="submit-listing-btn"
                    className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                  >
                    Create Listing
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Listings Grid */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">My Listings</h2>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-pulse text-gray-500">Loading...</div>
            </div>
          ) : listings.length === 0 ? (
            <Card className="p-12 text-center">
              <Package className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600 text-lg">No listings yet. Create your first one!</p>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.map((listing) => (
                <Card
                  key={listing.id}
                  data-testid={`listing-card-${listing.id}`}
                  className="p-6 rounded-2xl bg-white hover:shadow-xl transition-all duration-300 hover:scale-105"
                >
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-bold text-gray-800">{listing.title}</h3>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        listing.status === 'available'
                          ? 'bg-green-100 text-green-700'
                          : listing.status === 'assigned'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {listing.status}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-4 line-clamp-2">{listing.description}</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Package className="w-4 h-4" />
                      <span>{listing.food_type} - {listing.quantity}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-4 h-4" />
                      <span className="line-clamp-1">{listing.address}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <Clock className="w-4 h-4" />
                      <span>{new Date(listing.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default DonorDashboard;
