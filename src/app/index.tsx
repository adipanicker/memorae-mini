import { useState } from "react";
import { Button, Text, TextInput, View } from "react-native";
import { supabase } from "../../lib/supabase";

export default function Index() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [out, setOut] = useState("");

  const login = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setOut(error ? error.message : "logged in");
  };

  const addMemory = async () => {
    const { error } = await supabase
      .from("memories")
      .insert({ content: "test from app", type_code: "general" });
    if (error) return setOut(error.message);
    const { data, error: e2 } = await supabase
      .from("profile_stats")
      .select("*")
      .single();
    setOut(e2 ? e2.message : JSON.stringify(data, null, 2));
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 8 }}>
      <TextInput
        placeholder="email"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
        style={{ borderWidth: 1, padding: 8 }}
      />
      <TextInput
        placeholder="password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={{ borderWidth: 1, padding: 8 }}
      />
      <Button title="Login" onPress={login} />
      <Button title="Add test memory" onPress={addMemory} />
      <Text>{out}</Text>
    </View>
  );
}
