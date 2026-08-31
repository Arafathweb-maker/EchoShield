import { supabase } from "../lib/supabase";

const PROFILE_STORAGE_KEY = "echoshield_user_profile";

export const profileService = {
  async getProfile(user) {
    if (!user) return null;

    let profileData = null;

    // 1. Try to load from Supabase public.profiles
    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (!error && data) {
          profileData = data;
        } else if (!data) {
          // Self-healing: profile does not exist in DB yet, create it with default USER role
          const fallbackBadge = "SHIELD-" + (user.id || "").substring(0, 6).toUpperCase();
          const fallbackName =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "Investigator";

          const newProfile = {
            id: user.id,
            email: user.email,
            full_name: fallbackName,
            phone: user.user_metadata?.phone || "",
            role: "USER",
            badge_number: fallbackBadge,
            department: "Cyber Incident Response Team (CIRT)",
            status: "ACTIVE",
          };

          const { data: insertedData, error: insertError } = await supabase
            .from("profiles")
            .insert([newProfile])
            .select()
            .maybeSingle();

          if (!insertError && insertedData) {
            profileData = insertedData;
          } else {
            profileData = newProfile;
          }
        }
      }
    } catch (err) {
      console.warn("Supabase profile lookup failed, using fallback:", err);
    }

    // 2. Try localStorage cache if still null
    if (!profileData) {
      try {
        const cached = localStorage.getItem(`${PROFILE_STORAGE_KEY}_${user.id}`);
        if (cached) profileData = JSON.parse(cached);
      } catch {
        // Fallback
      }
    }

    // 3. Construct default fallback if needed
    if (!profileData) {
      profileData = {
        id: user.id,
        email: user.email,
        full_name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split("@")[0] ||
          "Investigator",
        phone: user.user_metadata?.phone || "+1 (555) 019-2834",
        role: "USER",
        badge_number: "SHIELD-" + (user.id || "000000").substring(0, 6).toUpperCase(),
        department: "Cyber Incident Response Team (CIRT)",
        avatar_url: "",
        created_at: user.created_at || new Date().toISOString(),
      };
    }

    // Update local cache
    try {
      localStorage.setItem(`${PROFILE_STORAGE_KEY}_${user.id}`, JSON.stringify(profileData));
    } catch {
      // Ignore storage errors
    }

    return profileData;
  },

  async updateProfile(user, updates) {
    if (!user) throw new Error("No user authenticated");

    // Whitelist only editable profile fields (NEVER allow standard profile update to change role)
    const allowedUpdates = {
      full_name: updates.full_name,
      phone: updates.phone,
      department: updates.department,
      avatar_url: updates.avatar_url,
      updated_at: new Date().toISOString(),
    };

    // Remove undefined values
    Object.keys(allowedUpdates).forEach((key) => {
      if (allowedUpdates[key] === undefined) delete allowedUpdates[key];
    });

    let updatedProfile = null;

    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .update(allowedUpdates)
          .eq("id", user.id)
          .select()
          .single();

        if (error) throw error;
        updatedProfile = data;

        await supabase.auth.updateUser({
          data: {
            full_name: allowedUpdates.full_name,
            phone: allowedUpdates.phone,
          },
        });
      }
    } catch (err) {
      console.warn("Could not persist profile to Supabase:", err);
    }

    if (!updatedProfile) {
      const current = await this.getProfile(user);
      updatedProfile = {
        ...current,
        ...allowedUpdates,
      };
    }

    try {
      localStorage.setItem(`${PROFILE_STORAGE_KEY}_${user.id}`, JSON.stringify(updatedProfile));
    } catch (e) {
      console.error("Failed to save profile cache", e);
    }

    return updatedProfile;
  },

  async getAllProfiles() {
    try {
      if (supabase) {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && data && data.length > 0) {
          return data;
        }
      }
    } catch (err) {
      console.warn("Failed to fetch all profiles from Supabase:", err);
    }

    return [];
  },

  async adminUpdateRole(userId, newRole) {
    if (!["USER", "INVESTIGATOR", "ADMIN"].includes(newRole)) {
      throw new Error(`Invalid role: ${newRole}. Must be USER, INVESTIGATOR, or ADMIN.`);
    }

    if (supabase) {
      const { data, error } = await supabase
        .from("profiles")
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq("id", userId)
        .select()
        .single();

      if (error) throw error;
      return data;
    }

    return { id: userId, role: newRole };
  },
};

export default profileService;
