import React, { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../App';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Heart, LogOut, MapPin, Package, Navigation } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const ReceiverDashboard = () => {
  const { user, logout, setUser } = useContext(AuthContext);
  const [listings, setListings] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [address, setAddress] = useState(user?.address || '');
  const [userLocation, setUserLocation] = useState(null);
  const [selectedListing, setSelectedListing] = useState(null);

  useEffect(() => {
    if (!user?.address) {
      setLocationDialogOpen(true);
    } else {
      setUserLocation([user.lat, user.lng]);
    }
    fetchListings();
    fetchMyRequests();
  }, [user]);

  const fetchListings = async () => {
    try {
      const response = await axios.get(`${API}/listings?status=available`);
      setListings(response.data);
    } catch (error) {
      console.error('Failed to fetch listings:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyRequests = async () => {
    try {
      const response = await axios.get(`${API}/requests`, { withCredentials: true });
      setMyRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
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
            setUserLocation([position.coords.latitude, position.coords.longitude]);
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

  const requestFood = async (listingId) => {
    if (!user?.address) {
      toast.error('Please set your location first');
      setLocationDialogOpen(true);
      return;
    }

    try {
      await axios.post(`${API}/requests`, { listing_id: listingId }, { withCredentials: true });
      toast.success('Food request submitted successfully!');
      fetchListings();
      fetchMyRequests();
    } catch (error) {
      toast.error('Failed to request food');
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return (R * c).toFixed(1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-lg bg-white/90 border-b border-orange-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Heart className="w-8 h-8 text-orange-600 fill-orange-600" />
            <span className="text-2xl font-bold text-orange-700">FoodMatch</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-700">{user?.name}</p>
              <p className="text-xs text-gray-500">Receiver</p>
            </div>
            <Button
              data-testid="receiver-logout-btn"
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
              <Label htmlFor="address">Organization Address</Label>
              <Input
                id="address"
                data-testid="receiver-address-input"
                placeholder="Enter your NGO/Shelter address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <Button
              data-testid="save-location-btn"
              onClick={saveLocation}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800"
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
          <h1 className="text-4xl font-bold mb-2 text-gray-800">Available Food Donations</h1>
          <p className="text-lg text-gray-600">Browse and request food for your organization</p>
        </div>

        {/* Map View */}
        {userLocation && listings.length > 0 && (
          <Card className="mb-8 p-4 rounded-2xl overflow-hidden">
            <h2 className="text-xl font-bold mb-4 text-gray-800">Food Locations Near You</h2>
            <div style={{ height: '400px' }} className="rounded-xl overflow-hidden">
              <MapContainer
                center={userLocation}
                zoom={12}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                />
                {/* User Location */}
                <Marker position={userLocation}>
                  <Popup>
                    <strong>Your Location</strong><br />
                    {user?.address}
                  </Popup>
                </Marker>
                {/* Food Listings */}
                {listings.map(listing => (
                  <Marker key={listing.id} position={[listing.lat, listing.lng]}>
                    <Popup>
                      <div className="p-2">
                        <strong>{listing.title}</strong><br />
                        <p className="text-sm">{listing.food_type}</p>
                        <p className="text-sm">{listing.quantity}</p>
                        <Button
                          size="sm"
                          onClick={() => requestFood(listing.id)}
                          className="mt-2 w-full"
                        >
                          Request
                        </Button>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </Card>
        )}

        {/* Listings Grid */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6 text-gray-800">Available Listings</h2>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-pulse text-gray-500">Loading...</div>
            </div>
          ) : listings.length === 0 ? (
            <Card className="p-12 text-center">
              <Package className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p className="text-gray-600 text-lg">No available listings at the moment</p>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.map((listing) => (
                <Card
                  key={listing.id}
                  data-testid={`available-listing-${listing.id}`}
                  className="p-6 rounded-2xl bg-white hover:shadow-xl transition-all duration-300 hover:scale-105"
                >
                  <h3 className="text-xl font-bold text-gray-800 mb-2">{listing.title}</h3>
                  <p className="text-gray-600 mb-4 line-clamp-2">{listing.description}</p>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Package className="w-4 h-4" />
                      <span>{listing.food_type} - {listing.quantity}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-4 h-4" />
                      <span className="line-clamp-1">{listing.address}</span>
                    </div>
                    {userLocation && (
                      <div className="flex items-center gap-2 text-orange-600 font-medium">
                        <Navigation className="w-4 h-4" />
                        <span>{calculateDistance(userLocation[0], userLocation[1], listing.lat, listing.lng)} km away</span>
                      </div>
                    )}
                  </div>
                  <Button
                    data-testid={`request-food-btn-${listing.id}`}
                    onClick={() => requestFood(listing.id)}
                    className="w-full bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800"
                  >
                    Request Food
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* My Requests */}
        <div>
          <h2 className="text-2xl font-bold mb-6 text-gray-800">My Requests</h2>
          {myRequests.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-gray-600 text-lg">No requests yet</p>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {myRequests.map((request) => (
                <Card
                  key={request.id}
                  data-testid={`request-card-${request.id}`}
                  className="p-6 rounded-2xl bg-white"
                >
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-lg font-bold text-gray-800">Request #{request.id.slice(0, 8)}</h3>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        request.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-700'
                          : request.status === 'assigned'
                          ? 'bg-blue-100 text-blue-700'
                          : request.status === 'in_transit'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {request.status}
                    </span>
                  </div>
                  <div className="text-sm text-gray-600">
                    <p>Requested: {new Date(request.requested_at).toLocaleString()}</p>
                    {request.driver_name && <p className="mt-2">Driver: {request.driver_name}</p>}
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

export default ReceiverDashboard;