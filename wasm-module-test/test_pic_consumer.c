typedef unsigned int uint32_t;

extern uint32_t provider_add(uint32_t value);

volatile uint32_t consumer_counter = 10;

uint32_t module_entry(void)
{
    consumer_counter++;

    return provider_add(5);
}

uint32_t consumer_get_counter(void)
{
    return consumer_counter;
}
