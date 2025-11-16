import React, { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../App';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Heart, LogOut, MapPin, Navigation, Truck, Package } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DriverDashboard = () => {
  const { user, logout, setUser } = useContext(AuthContext);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [address, setAddress] = useState(user?.address || '');

  useEffect(() => {
    if (!user?.address) {
      setLocationDialogOpen(true);
    }
    fetchDeliveries();
  }, [user]);

  const fetchDeliveries = async () => {
    try {
      const response = await axios.get(`${API}/deliveries`, { withCredentials: true });
      setDeliveries(response.data);
    } catch (error) {
      console.error('Failed to fetch deliveries:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveLocation = async () => {
    if (!address) {
      toast.error('Please enter your address');
      return;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const response = await axios.put(
              `${API}/auth/profile`,
              {
                address,
                lat: position.coords.latitude,
                lng: position.coords.longitude
              },
              { withCredentials: true }
            );
            setUser(response.data);
            setLocationDialogOpen(false);
            toast.success('Location saved successfully!');
          } catch (error) {
            toast.error('Failed to save location');
          }
        },
        () => {
          toast.error('Please enable location access');
        }
      );
    }
  };

  const updateDeliveryStatus = async (deliveryId, status) => {
    try {
      await axios.put(
        `${API}/deliveries/${deliveryId}/status`,
        { status },
        { withCredentials: true }
      );
      toast.success(`Delivery status updated to ${status}`);
      fetchDeliveries();
    } catch (error) {
      toast.error('Failed to update delivery status');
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
              <p className="text-xs text-gray-500">Driver</p>
            </div>
            <Button
              data-testid="driver-logout-btn"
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

      {/* Location Dialog */}
      <Dialog open={locationDialogOpen} onOpenChange={setLocationDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Your Location</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label htmlFor="address">Your Address</Label>
              <Input
                id="address"
                data-testid="driver-address-input"
                placeholder="Enter your address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <Button
              data-testid="save-driver-location-btn"
              onClick={saveLocation}
              className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
            >
              <Navigation className="w-4 h-4 mr-2" />
              Save Location
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 text-gray-800">My Deliveries</h1>
          <p className="text-lg text-gray-600">Manage your delivery assignments</p>
        </div>

        {/* Deliveries */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-pulse text-gray-500">Loading...</div>
          </div>
        ) : deliveries.length === 0 ? (
          <Card className="p-12 text-center">
            <Truck className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <p className="text-gray-600 text-lg">No deliveries assigned yet</p>
            <p className="text-sm text-gray-500 mt-2">Check back soon for new assignments!</p>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {deliveries.map((delivery) => (
              <Card
                key={delivery.id}
                data-testid={`delivery-card-${delivery.id}`}
                className="p-6 rounded-2xl bg-white hover:shadow-xl transition-all duration-300"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-600 to-green-700 flex items-center justify-center">
                      <Truck className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-800">Delivery</h3>
                      <p className="text-xs text-gray-500">#{delivery.id.slice(0, 8)}</p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      delivery.status === 'assigned'
                        ? 'bg-blue-100 text-blue-700'
                        : delivery.status === 'in_transit'
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {delivery.status}
                  </span>
                </div>

                <div className="space-y-3 mb-4 text-sm">
                  {delivery.pickup_time && (
                    <div className="text-gray-600">
                      <span className="font-medium">Picked up:</span>{' '}
                      {new Date(delivery.pickup_time).toLocaleString()}
                    </div>
                  )}
                  {delivery.delivery_time && (
                    <div className="text-gray-600">
                      <span className="font-medium">Delivered:</span>{' '}
                      {new Date(delivery.delivery_time).toLocaleString()}
                    </div>
                  )}
                  {delivery.distance && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Navigation className="w-4 h-4" />
                      <span>{delivery.distance} km</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {delivery.status === 'assigned' && (
                    <Button
                      data-testid={`start-delivery-btn-${delivery.id}`}
                      onClick={() => updateDeliveryStatus(delivery.id, 'in_transit')}
                      className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                    >
                      Start Delivery
                    </Button>
                  )}
                  {delivery.status === 'in_transit' && (
                    <Button
                      data-testid={`complete-delivery-btn-${delivery.id}`}
                      onClick={() => updateDeliveryStatus(delivery.id, 'delivered')}
                      className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                    >
                      Complete Delivery
                    </Button>
                  )}
                  {delivery.status === 'delivered' && (
                    <div className="text-center text-green-600 font-medium py-2">
                      ✓ Completed
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default DriverDashboard;
