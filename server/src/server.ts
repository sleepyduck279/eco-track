import express, { Express, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

dotenv.config();

console.log('Starting Eco Track Server...');

const app: Express = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecotrack';

console.log('Connecting to MongoDB...');
console.log('MongoDB URI:', MONGODB_URI);

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB successfully');
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  energyGoal: { type: Number, default: 0 }
});

const User = mongoose.model('User', userSchema);

const applianceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  type: { type: String, required: true },
  wattage: { type: Number, required: true },
  status: { type: String, enum: ['on', 'off'], default: 'off' },
  createdAt: { type: Date, default: Date.now }
});

const Appliance = mongoose.model('Appliance', applianceSchema);

const consumptionSchema = new mongoose.Schema({
  applianceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appliance', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  energyUsed: { type: Number, required: true },
  cost: { type: Number, required: true },
  carbonFootprint: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  duration: { type: Number, required: true }
});

consumptionSchema.index({ userId: 1, timestamp: -1 });
consumptionSchema.index({ applianceId: 1, timestamp: -1 });

const Consumption = mongoose.model('Consumption', consumptionSchema);

interface AuthRequest extends Request {
  userId?: string;
}

const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      res.status(403).json({ error: 'Invalid or expired token' });
      return;
    }
    req.userId = decoded.userId;
    next();
  });
};

app.post('/api/auth/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      res.status(400).json({ error: 'All fields are required' });
      return;
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(400).json({ error: 'Email already registered' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ email, password: hashedPassword, name });
    await user.save();

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: { id: user._id, email: user.email, name: user.name }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: { id: user._id, email: user.email, name: user.name }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/auth/me', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.userId).select('-password');
    res.json(user);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/appliances', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const appliances = await Appliance.find({ userId: req.userId });
    res.json(appliances);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/appliances', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, type, wattage } = req.body;
    
    const appliance = new Appliance({
      userId: req.userId,
      name,
      type,
      wattage
    });
    
    await appliance.save();
    res.status(201).json(appliance);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/appliances/:id', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.body;
    const appliance = await Appliance.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { status },
      { new: true }
    );
    
    if (!appliance) {
      res.status(404).json({ error: 'Appliance not found' });
      return;
    }
    
    res.json(appliance);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/appliances/:id', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const appliance = await Appliance.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId
    });
    
    if (!appliance) {
      res.status(404).json({ error: 'Appliance not found' });
      return;
    }
    
    res.json({ message: 'Appliance deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/consumption', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { applianceId, duration } = req.body;
    
    const appliance = await Appliance.findOne({ _id: applianceId, userId: req.userId });
    if (!appliance) {
      res.status(404).json({ error: 'Appliance not found' });
      return;
    }
    
    const energyUsed = (appliance.wattage * duration) / (60 * 1000);
    const cost = energyUsed * 0.12;
    const carbonFootprint = energyUsed * 0.92;
    
    const consumption = new Consumption({
      applianceId,
      userId: req.userId,
      energyUsed,
      cost,
      carbonFootprint,
      duration
    });
    
    await consumption.save();
    res.status(201).json(consumption);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/consumption', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, applianceId } = req.query;
    
    const query: any = { userId: req.userId };
    
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate as string);
      if (endDate) query.timestamp.$lte = new Date(endDate as string);
    }
    
    if (applianceId) {
      query.applianceId = applianceId;
    }
    
    const consumption = await Consumption.find(query)
      .populate('applianceId', 'name type')
      .sort({ timestamp: -1 });
    
    res.json(consumption);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/analytics', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { period = 'week' } = req.query;
    
    let startDate = new Date();
    if (period === 'day') {
      startDate.setDate(startDate.getDate() - 1);
    } else if (period === 'week') {
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === 'month') {
      startDate.setMonth(startDate.getMonth() - 1);
    }
    
    const analytics = await Consumption.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(req.userId),
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalEnergy: { $sum: '$energyUsed' },
          totalCost: { $sum: '$cost' },
          totalCarbon: { $sum: '$carbonFootprint' },
          count: { $sum: 1 }
        }
      }
    ]);
    
    const byAppliance = await Consumption.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(req.userId),
          timestamp: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$applianceId',
          totalEnergy: { $sum: '$energyUsed' },
          totalCost: { $sum: '$cost' }
        }
      },
      {
        $lookup: {
          from: 'appliances',
          localField: '_id',
          foreignField: '_id',
          as: 'appliance'
        }
      },
      {
        $unwind: '$appliance'
      }
    ]);
    
    res.json({
      summary: analytics[0] || { totalEnergy: 0, totalCost: 0, totalCarbon: 0, count: 0 },
      byAppliance
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/recommendations', authenticateToken, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentConsumption = await Consumption.find({
      userId: req.userId,
      timestamp: { $gte: sevenDaysAgo }
    }).populate('applianceId');
    
    const applianceUsage: { [key: string]: number } = {};
    recentConsumption.forEach(record => {
      const appliance = record.applianceId as any;
      if (appliance && appliance.name) {
        applianceUsage[appliance.name] = (applianceUsage[appliance.name] || 0) + record.energyUsed;
      }
    });
    
    const recommendations: Array<{
      appliance: string;
      message: string;
      potentialSavings: string;
      priority: string;
    }> = [];
    
    for (const [name, usage] of Object.entries(applianceUsage)) {
      if (usage > 10) {
        recommendations.push({
          appliance: name,
          message: `Your ${name} has used ${usage.toFixed(2)} kWh this week. Consider reducing usage during peak hours.`,
          potentialSavings: (usage * 0.2 * 0.12).toFixed(2),
          priority: 'high'
        });
      } else if (usage > 5) {
        recommendations.push({
          appliance: name,
          message: `Moderate usage detected for ${name}. Ensure it's turned off when not in use.`,
          potentialSavings: (usage * 0.1 * 0.12).toFixed(2),
          priority: 'medium'
        });
      }
    }
    
    if (recommendations.length === 0) {
      recommendations.push({
        appliance: 'General',
        message: 'Great job! Your energy consumption is within optimal range.',
        potentialSavings: '0',
        priority: 'low'
      });
    }
    
    res.json(recommendations);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Backend API: http://localhost:${PORT}`);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  console.error('Unhandled Rejection:', error);
  process.exit(1);
});